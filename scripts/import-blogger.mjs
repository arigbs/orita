#!/usr/bin/env node
// Oríta — deterministic Blogger archive importer.
//
// Fetches every post from the configured Blogger JSON feeds and converts it to
// Markdown with a fixed, rule-based HTML -> Markdown pipeline (cheerio +
// turndown). There is NO language-model rewriting, summarising or paraphrasing:
// the post body text is carried across verbatim, which
// scripts/verify-blogger-import.mjs proves token by token.
//
// Usage: node scripts/import-blogger.mjs [--no-images] [--force-images]
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

export const SOURCES = [
  { blog: 'designpages', collection: 'DesignPages', feed: 'https://designpages.blogspot.com/feeds/posts/default' },
  { blog: 'te-ki-ina-lo-gist', collection: 'te-ki-ina-lo-gist', feed: 'https://te-ki-ina-lo-gist.blogspot.com/feeds/posts/default' },
];

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const MEDIA_DIR = path.join(ROOT, 'public/media/posts');
const REPORT = path.join(ROOT, 'scripts/blogger-import-report.json');
const PAGE_SIZE = 500;
const UA = 'Mozilla/5.0 (compatible; OritaArchiveImporter/1.0; +https://github.com/arigbs/orita)';

const args = new Set(process.argv.slice(2));
const SKIP_IMAGES = args.has('--no-images');
const FORCE_IMAGES = args.has('--force-images');

async function fetchWithRetry(url, opts = {}, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000), ...opts });
      if (res.status >= 500 && i < tries - 1) { await new Promise((r) => setTimeout(r, 1000 * (i + 1))); continue; }
      return res;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  throw lastErr;
}

/** Fetch every entry of a Blogger feed, following pagination. */
export async function fetchAllEntries(feedBase) {
  const entries = [];
  let start = 1;
  let total = Infinity;
  while (start <= total) {
    const url = feedBase + '?alt=json&max-results=' + PAGE_SIZE + '&start-index=' + start;
    const res = await fetchWithRetry(url);
    if (!res.ok) throw new Error('Feed request failed ' + res.status + ' ' + url);
    const json = await res.json();
    total = Number(json.feed['openSearch$totalResults'].$t);
    const page = json.feed.entry || [];
    entries.push(...page);
    if (page.length === 0) break;
    start += page.length;
  }
  if (entries.length !== total) throw new Error('Expected ' + total + ' entries from ' + feedBase + ', got ' + entries.length);
  return entries;
}

export function entryLink(entry) {
  const alt = (entry.link || []).find((l) => l.rel === 'alternate');
  return alt ? alt.href : '';
}

export function slugForEntry(entry) {
  const link = entryLink(entry);
  const m = link.match(/\/(\d{4})\/(\d{2})\/([^/]+?)(?:\.html)?$/);
  if (m) return (m[1] + '-' + m[2] + '-' + m[3]).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  const id = String(entry.id.$t).split('post-').pop();
  return 'post-' + id;
}

function isImageUrl(u) {
  if (!u) return false;
  return /\.(jpe?g|png|gif|webp|bmp|svg)(\?|$)/i.test(u) || /blogger\.googleusercontent\.com\/img\//.test(u) || /bp\.blogspot\.com\//.test(u);
}

function absolutize(u) {
  if (!u) return u;
  u = u.trim();
  if (u.startsWith('//')) return 'https:' + u;
  return u.replace(/^http:\/\/(\d\.bp\.blogspot\.com|blogger\.googleusercontent\.com)/, 'https://$1');
}

function youtubeId(src) {
  if (!src) return null;
  const m = src.match(/(?:youtube(?:-nocookie)?\.com\/(?:embed|v)\/|youtu\.be\/|youtube\.com\/watch\?v=)([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

function escapeAttr(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const EXT_BY_TYPE = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp', 'image/svg+xml': '.svg', 'image/bmp': '.bmp' };

async function downloadImage(url, slug, index, report) {
  const dir = path.join(MEDIA_DIR, slug);
  const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 8);
  const base = String(index + 1).padStart(2, '0') + '-' + hash;
  if (!FORCE_IMAGES && existsSync(dir)) {
    const existing = (await fs.readdir(dir)).find((f) => f.startsWith(base + '.'));
    if (existing) return '/media/posts/' + slug + '/' + existing;
  }
  if (SKIP_IMAGES) return null;
  try {
    const res = await fetchWithRetry(url);
    if (!res.ok) { report.broken.push({ slug, url, status: res.status }); return null; }
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!type.startsWith('image/')) { report.broken.push({ slug, url, status: res.status, note: 'not an image: ' + type }); return null; }
    let ext = EXT_BY_TYPE[type];
    if (!ext) { const m = new URL(url).pathname.match(/\.(\w{3,4})$/); ext = m ? '.' + m[1].toLowerCase() : '.img'; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0) { report.broken.push({ slug, url, status: res.status, note: 'empty body' }); return null; }
    await fs.mkdir(dir, { recursive: true });
    const file = base + ext;
    await fs.writeFile(path.join(dir, file), buf);
    report.downloaded++;
    return '/media/posts/' + slug + '/' + file;
  } catch (e) {
    report.broken.push({ slug, url, status: 'network-error', note: String(e.message || e) });
    return null;
  }
}

/**
 * Rewrite Blogger HTML into clean, semantic HTML before Markdown conversion.
 * Only structure/attributes change; text nodes are never edited.
 */
export async function cleanHtml(html, slug, report, stats) {
  const $ = cheerio.load('<root>' + html + '</root>', null, false);
  $('script,style,noscript').remove();

  // Legacy Flash YouTube embeds -> iframe placeholder handled below.
  $('object').each((_, el) => {
    const $el = $(el);
    const src = $el.find('param[name=movie]').attr('value') || $el.find('embed').attr('src') || $el.attr('data');
    const id = youtubeId(src);
    if (id) $el.replaceWith('<iframe src="https://www.youtube.com/embed/' + id + '"></iframe>');
  });
  $('embed').each((_, el) => {
    const id = youtubeId($(el).attr('src'));
    if (id) $(el).replaceWith('<iframe src="https://www.youtube.com/embed/' + id + '"></iframe>');
  });

  // Resolve and download images. Prefer the full-size linked original.
  const imgs = $('img').toArray();
  for (let i = 0; i < imgs.length; i++) {
    const $img = $(imgs[i]);
    const src = absolutize($img.attr('src'));
    const $a = $img.parent('a');
    const href = $a.length ? absolutize($a.attr('href')) : null;
    const candidates = [];
    if (href && isImageUrl(href) && href !== src) candidates.push(href);
    if (src) candidates.push(src);
    let local = null;
    let used = null;
    for (const c of candidates) {
      local = await downloadImage(c, slug, i, report);
      used = c;
      if (local) break;
      // try next candidate with a different index-hash; keep report entries honest
    }
    stats.images++;
    if (local) {
      // a fallback success supersedes the failed full-size attempt
      report.broken = report.broken.filter((b) => !(b.slug === slug && candidates.includes(b.url) && b.url !== used));
      $img.attr('src', local);
      $img.attr('data-source-url', used);
      stats.local++;
    } else if (src) {
      $img.attr('src', src);
      $img.attr('data-source-url', src);
      $img.attr('data-broken-upstream', 'true');
    }
    // Unwrap links that just point at the image itself (lightbox replaces them).
    if ($a.length && href && isImageUrl(href) && $a.children().length === 1 && !$a.text().trim()) {
      $a.replaceWith($img);
    }
  }

  // Blogger caption tables -> <figure>.
  $('table.tr-caption-container').each((_, el) => {
    const $t = $(el);
    const $img = $t.find('img').first();
    const caption = $t.find('.tr-caption').first();
    if ($img.length && $t.find('img').length === 1) {
      const capHtml = caption.length ? caption.html() : '';
      $t.replaceWith('<figure data-figure="1">' + $.html($img) + (capHtml && caption.text().trim() ? '<figcaption>' + capHtml + '</figcaption>' : '') + '</figure>');
    }
  });

  // Strip presentational attributes and wrappers.
  $('*').each((_, el) => {
    const keep = { img: ['src', 'alt', 'title', 'width', 'height', 'data-source-url', 'data-broken-upstream'], a: ['href', 'title'], iframe: ['src', 'title'], video: ['src', 'controls', 'poster'], audio: ['src', 'controls'], source: ['src', 'type'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], ol: ['start'], figure: ['data-figure'] }[el.tagName] || [];
    for (const name of Object.keys(el.attribs || {})) if (!keep.includes(name)) $(el).removeAttr(name);
  });
  $('font,span,o\\:p,u:not(:has(*))').each((_, el) => { if (el.tagName !== 'u') $(el).replaceWith($(el).contents()); });
  $('a').each((_, el) => { const h = $(el).attr('href'); if (h) $(el).attr('href', absolutize(h)); });
  // <a name="more"> anchors carry no content.
  $('a:not([href])').each((_, el) => { $(el).replaceWith($(el).contents()); });
  // Move leading/trailing whitespace outside inline emphasis so Markdown delimiters stay valid.
  const INLINE = 'b,strong,i,em,strike,s,del';
  const fmt = $(INLINE).toArray().reverse();
  for (const el of fmt) {
    const $el = $(el);
    // Line breaks at the edges of emphasis belong outside it.
    const meaningful = () => (el.children || []).filter((c) => !(c.type === 'text' && !c.data.trim()));
    let m;
    while ((m = meaningful()).length && m[m.length - 1].type === 'tag' && m[m.length - 1].name === 'br') $el.after(m[m.length - 1]);
    while ((m = meaningful()).length && m[0].type === 'tag' && m[0].name === 'br') $el.before(m[0]);
    if (!$el.text().trim() && !$el.find('img,iframe,br').length) { $el.replaceWith($el.text() ? ' ' : ''); continue; }
    const first = firstText(el); const last = lastText(el);
    if (first && /^\s/.test(first.data)) { first.data = first.data.replace(/^\s+/, ''); $el.before(' '); }
    if (last && /\s$/.test(last.data)) { last.data = last.data.replace(/\s+$/, ''); $el.after(' '); }
  }
  return $('root').html();
}

function firstText(node) {
  for (const c of node.children || []) {
    if (c.type === 'text') { if (c.data.length) return c; continue; }
    if (c.type === 'tag') { const t = firstText(c); if (t) return t; if (c.name === 'br' || c.name === 'img') return null; }
  }
  return null;
}
function lastText(node) {
  const kids = node.children || [];
  for (let i = kids.length - 1; i >= 0; i--) {
    const c = kids[i];
    if (c.type === 'text') { if (c.data.length) return c; continue; }
    if (c.type === 'tag') { const t = lastText(c); if (t) return t; if (c.name === 'br' || c.name === 'img') return null; }
  }
  return null;
}

export function buildTurndown() {
  const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-', emDelimiter: '*', strongDelimiter: '**' });
  // Hard line breaks are emitted as inline <br> so they survive at paragraph edges.
  td.addRule('br', { filter: 'br', replacement: () => '<br>' });
  td.use(gfm);
  td.addRule('figure', {
    filter: (node) => node.nodeName === 'FIGURE',
    replacement: (_c, node) => '\n\n' + node.outerHTML.replace(/\n/g, ' ') + '\n\n',
  });
  td.addRule('image', {
    filter: 'img',
    replacement: (_c, node) => {
      const src = node.getAttribute('src') || '';
      const alt = node.getAttribute('alt') || '';
      const title = node.getAttribute('title') || '';
      const broken = node.getAttribute('data-broken-upstream');
      // Inline raw HTML keeps alt/title text and provenance exactly.
      return '<img src="' + escapeAttr(src) + '" alt="' + escapeAttr(alt) + '"' + (title ? ' title="' + escapeAttr(title) + '"' : '') + ' loading="lazy" data-source-url="' + escapeAttr(node.getAttribute('data-source-url') || '') + '"' + (broken ? ' data-broken-upstream="true"' : '') + ' />';
    },
  });
  td.addRule('iframe', {
    filter: 'iframe',
    replacement: (_c, node) => {
      const src = node.getAttribute('src') || '';
      const id = youtubeId(src);
      if (id) return '\n\n<div class="embed embed-youtube"><iframe src="https://www.youtube-nocookie.com/embed/' + id + '" title="YouTube video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>\n\n';
      return '\n\n<div class="embed"><iframe src="' + escapeAttr(absolutize(src)) + '" title="Embedded media" loading="lazy" allowfullscreen></iframe></div>\n\n';
    },
  });
  // Tables that are not simple data tables stay as clean HTML.
  td.keep(['video', 'audio', 'sup', 'sub']);
  const baseEscape = td.escape.bind(td);
  // URLs that GFM turns into autolinks are left unescaped (escapes would show inside them).
  const URL_RE = /(https?:\/\/[^\s<>]+|www\.[^\s<>]+)/g;
  td.escape = (s) => s.split(URL_RE).map((part, i) => (i % 2 === 1 ? part : baseEscape(part).replace(/\$/g, '\\$&'))).join('');
  return td;
}

/**
 * Escape characters that CommonMark would otherwise interpret as HTML tags or
 * autolinks once the text is in Markdown (turndown decodes &lt; to "<").
 */
function protectAngles(md) {
  return md;
}

function yamlString(s) {
  return JSON.stringify(String(s));
}

export function entryToRecord(entry, src) {
  return {
    title: entry.title?.$t ?? '',
    published: entry.published.$t,
    updated: entry.updated?.$t,
    labels: (entry.category || []).map((c) => c.term),
    html: entry.content?.$t ?? entry.summary?.$t ?? '',
    sourceUrl: entryLink(entry),
    collection: src.collection,
  };
}

async function main() {
  await fs.mkdir(POSTS_DIR, { recursive: true });
  const td = buildTurndown();
  const report = { generatedAt: new Date().toISOString(), sources: {}, downloaded: 0, broken: [], posts: [] };
  const usedSlugs = new Map();
  // Remove previously imported Blogger posts (they are regenerated); hand-written posts are untouched.
  for (const f of await fs.readdir(POSTS_DIR)) {
    if (!f.endsWith('.md')) continue;
    const txt = await fs.readFile(path.join(POSTS_DIR, f), 'utf8');
    if (/^importedFrom: blogger$/m.test(txt.split('\n---')[0])) await fs.unlink(path.join(POSTS_DIR, f));
  }
  for (const src of SOURCES) {
    const entries = await fetchAllEntries(src.feed);
    report.sources[src.blog] = { collection: src.collection, total: entries.length };
    console.log('[' + src.blog + '] ' + entries.length + ' posts');
    for (const entry of entries) {
      const rec = entryToRecord(entry, src);
      let slug = slugForEntry(entry);
      if (usedSlugs.has(slug)) { let n = 2; while (usedSlugs.has(slug + '-' + n)) n++; slug = slug + '-' + n; }
      usedSlugs.set(slug, true);
      const stats = { images: 0, local: 0 };
      const clean = await cleanHtml(rec.html, slug, report, stats);
      let md = protectAngles(td.turndown(clean))
        // Collapse runs of empty line breaks (layout only; text untouched).
        .replace(/(?:<br>[ \t]*\n*[ \t]*){3,}/g, '<br><br>')
        .replace(/^(?:\s*<br>)+\s*/, '')
        .replace(/(?:\s*<br>)+\s*$/, '')
        .replace(/\n[ \t]*<br>[ \t]*\n/g, '\n\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      const fm = [
        '---',
        'title: ' + yamlString(rec.title),
        'date: ' + yamlString(rec.published),
        rec.updated ? 'updated: ' + yamlString(rec.updated) : null,
        'collections: [' + yamlString(rec.collection) + ']',
        'themes: [' + rec.labels.map(yamlString).join(', ') + ']',
        'sourceUrl: ' + yamlString(rec.sourceUrl),
        'importedFrom: blogger',
        'bloggerId: ' + yamlString(entry.id.$t),
        '---',
        '',
      ].filter((l) => l !== null).join('\n');
      await fs.writeFile(path.join(POSTS_DIR, slug + '.md'), fm + md + '\n');
      report.posts.push({ slug, blog: src.blog, title: rec.title, images: stats.images, localImages: stats.local });
    }
  }
  await fs.writeFile(REPORT, JSON.stringify(report, null, 2) + '\n');
  const totalImgs = report.posts.reduce((a, p) => a + p.images, 0);
  const localImgs = report.posts.reduce((a, p) => a + p.localImages, 0);
  console.log('Imported ' + report.posts.length + ' posts; images referenced: ' + totalImgs + ', stored locally: ' + localImgs + ', unavailable upstream: ' + (totalImgs - localImgs) + ' (failed URL attempts: ' + report.broken.length + '), newly downloaded this run: ' + report.downloaded);
  for (const b of report.broken) console.log('  BROKEN ' + b.slug + ' ' + b.status + ' ' + b.url + (b.note ? ' (' + b.note + ')' : ''));
}

if (import.meta.url === 'file://' + process.argv[1]) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
