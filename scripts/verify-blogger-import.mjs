#!/usr/bin/env node
// Oríta — Blogger import verifier.
//
// Re-fetches the raw Blogger JSON feeds and checks every imported Markdown post
// against them:
//   * exact title match
//   * exact publication date match (string and instant)
//   * normalized plain-text body fidelity: the Markdown is rendered with the
//     same remark/rehype pipeline Astro uses (GFM + raw HTML + math), reduced
//     to plain text, and compared token-for-token with the Blogger HTML text
//   * image count, and existence of every locally stored image file
// Exits non-zero on any title/date/text discrepancy, missing post, or missing
// local image file. Upstream images that Blogger itself no longer serves are
// reported honestly but do not fail the run (nothing can be downloaded).
import fs from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import * as cheerio from 'cheerio';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeKatex from 'rehype-katex';
import { toHtml } from 'hast-util-to-html';
import { SOURCES, fetchAllEntries, entryToRecord } from './import-blogger.mjs';
import { htmlToPlainText, tokens } from './lib/plaintext.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const PUBLIC_DIR = path.join(ROOT, 'public');
const verbose = process.argv.includes('--verbose');

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype, { allowDangerousHtml: true }).use(rehypeRaw).use(rehypeKatex);

async function renderMarkdown(md) {
  const tree = await processor.run(processor.parse(md));
  return toHtml(tree);
}

function splitFrontmatter(txt) {
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('no frontmatter');
  return { data: YAML.parse(m[1]), body: m[2] };
}

function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i < n && a[i] === b[i]) i++;
  return { index: i, expected: a.slice(Math.max(0, i - 6), i + 8).join(' '), actual: b.slice(Math.max(0, i - 6), i + 8).join(' ') };
}

async function main() {
  const files = (await fs.readdir(POSTS_DIR)).filter((f) => f.endsWith('.md'));
  const byId = new Map();
  for (const f of files) {
    const txt = await fs.readFile(path.join(POSTS_DIR, f), 'utf8');
    const { data, body } = splitFrontmatter(txt);
    if (data.importedFrom === 'blogger') byId.set(data.bloggerId, { file: f, data, body });
  }

  const summary = { posts: 0, pass: 0, fail: 0, imagesExpected: 0, imagesLocal: 0, imagesBrokenUpstream: [], perSource: {} };
  const failures = [];
  const seen = new Set();

  for (const src of SOURCES) {
    const entries = await fetchAllEntries(src.feed);
    summary.perSource[src.collection] = { feed: entries.length, imported: 0, pass: 0 };
    for (const entry of entries) {
      summary.posts++;
      const rec = entryToRecord(entry, src);
      const post = byId.get(entry.id.$t);
      const problems = [];
      if (!post) {
        failures.push({ id: entry.id.$t, title: rec.title, problems: ['MISSING: no imported Markdown file'] });
        summary.fail++;
        continue;
      }
      seen.add(entry.id.$t);
      summary.perSource[src.collection].imported++;
      // Title
      if (post.data.title !== rec.title) problems.push('TITLE mismatch: expected ' + JSON.stringify(rec.title) + ' got ' + JSON.stringify(post.data.title));
      // Date
      const d = post.data.date;
      if (String(d) !== rec.published || new Date(d).getTime() !== new Date(rec.published).getTime()) problems.push('DATE mismatch: expected ' + rec.published + ' got ' + d);
      // Collection + source
      if (!Array.isArray(post.data.collections) || post.data.collections[0] !== src.collection) problems.push('COLLECTION mismatch');
      if (post.data.sourceUrl !== rec.sourceUrl) problems.push('SOURCE URL mismatch');
      const labels = rec.labels;
      if (JSON.stringify(post.data.themes || []) !== JSON.stringify(labels)) problems.push('LABELS/THEMES mismatch');
      // Body text
      const expected = tokens(htmlToPlainText(rec.html));
      const rendered = await renderMarkdown(post.body);
      const actual = tokens(htmlToPlainText(rendered));
      if (expected.join(' ') !== actual.join(' ')) {
        const fd = firstDiff(expected, actual);
        problems.push('TEXT mismatch at token ' + fd.index + ' (expected ' + expected.length + ' tokens, got ' + actual.length + ')\n      expected: ' + fd.expected + '\n      actual:   ' + fd.actual);
      }
      // Images
      const $src = cheerio.load(rec.html);
      const $out = cheerio.load(rendered);
      const expectedImgs = $src('img').length;
      const outImgs = $out('img').toArray();
      summary.imagesExpected += expectedImgs;
      if (outImgs.length !== expectedImgs) problems.push('IMAGE COUNT mismatch: expected ' + expectedImgs + ' got ' + outImgs.length);
      for (const img of outImgs) {
        const s = $out(img).attr('src') || '';
        if (s.startsWith('/media/')) {
          const p = path.join(PUBLIC_DIR, s);
          if (!existsSync(p) || statSync(p).size === 0) problems.push('LOCAL IMAGE missing: ' + s);
          else summary.imagesLocal++;
        } else if ($out(img).attr('data-broken-upstream')) {
          summary.imagesBrokenUpstream.push({ post: post.file, url: s });
        } else {
          problems.push('IMAGE not localised and not marked broken: ' + s);
        }
      }
      if (problems.length) { summary.fail++; failures.push({ id: entry.id.$t, file: post.file, title: rec.title, problems }); }
      else { summary.pass++; summary.perSource[src.collection].pass++; if (verbose) console.log('PASS ' + post.file + ' (' + expected.length + ' tokens, ' + expectedImgs + ' images)'); }
    }
  }
  for (const [id, p] of byId) if (!seen.has(id)) { summary.fail++; failures.push({ id, file: p.file, problems: ['ORPHAN: imported post no longer in feed'] }); }

  for (const f of failures) {
    console.log('FAIL ' + (f.file || f.id) + ' — ' + JSON.stringify(f.title || ''));
    for (const p of f.problems) console.log('    ' + p);
  }
  console.log('\nBlogger import verification');
  for (const [c, s] of Object.entries(summary.perSource)) console.log('  ' + c + ': feed ' + s.feed + ', imported ' + s.imported + ', passed ' + s.pass);
  console.log('  Total: ' + summary.pass + '/' + summary.posts + ' passed (title, date, text, images)');
  console.log('  Images: ' + summary.imagesExpected + ' in source, ' + summary.imagesLocal + ' stored locally, ' + summary.imagesBrokenUpstream.length + ' broken upstream');
  for (const b of summary.imagesBrokenUpstream) console.log('    broken upstream: ' + b.url + ' (' + b.post + ')');
  await fs.writeFile(path.join(ROOT, 'scripts/blogger-verify-report.json'), JSON.stringify({ ...summary, failures }, null, 2) + '\n');
  process.exit(summary.fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
