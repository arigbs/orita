#!/usr/bin/env node
// Oríta — deterministic importer for Ayodele Arigbabu's articles first
// published in The Guardian Life (theguardianlifemagazine.blogspot.com).
//
// Reads the raw Blogger JSON feed saved at the path given (default
// ../guardianlife/all.json) and converts each listed article with the exact
// same rule-based HTML -> Markdown pipeline as scripts/import-blogger.mjs
// (cleanHtml + buildTurndown, exported from it). No language-model rewriting.
//
// Posts are marked "importedFrom: guardianlife", so scripts/import-blogger.mjs
// (which only regenerates "importedFrom: blogger" posts) never touches them.
//
// Usage: node scripts/import-guardianlife.mjs [path/to/all.json]
import fs from 'node:fs/promises';
import path from 'node:path';
import { slugForEntry, entryToRecord, cleanHtml, buildTurndown } from './import-blogger.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const REPORT = path.join(ROOT, 'scripts/guardianlife-import-report.json');
const FEED = path.resolve(process.argv[2] || path.join(ROOT, '../guardianlife/all.json'));

// The 4 Guardian Life articles by Ayodele Arigbabu not already in Oríta.
export const ARTICLES = [
  'https://theguardianlifemagazine.blogspot.com/2010/05/who-gets-terra-kultures-nod-for-phase-2.html',
  'https://theguardianlifemagazine.blogspot.com/2009/09/ibadan-sleuths-pilgrimage.html',
  'https://theguardianlifemagazine.blogspot.com/2009/09/just-before-theatre-of-absurd.html',
  'https://theguardianlifemagazine.blogspot.com/2009/03/beauty-in-railway-junkyard.html',
];

export const SOURCE = { blog: 'guardianlife', collection: 'DesignPages' };

export async function loadGuardianLifeEntries(feedPath = FEED) {
  const json = JSON.parse(await fs.readFile(feedPath, 'utf8'));
  return Array.isArray(json) ? json : json.feed.entry;
}

export function yamlString(s) {
  return JSON.stringify(String(s));
}

// Magazine edition labels ("Edition 230", ...) are not kept as themes.
export const EDITION_LABEL = /^Edition\s+\d+/;
export function themesFor(labels) {
  return labels.filter((l) => !EDITION_LABEL.test(l));
}

async function main() {
  const entries = await loadGuardianLifeEntries();
  const td = buildTurndown();
  const report = { generatedAt: new Date().toISOString(), feed: FEED, downloaded: 0, broken: [], posts: [] };
  for (const wanted of ARTICLES) {
    const matches = entries.filter((e) => (e.link || []).some((l) => l.rel === 'alternate' && l.href === wanted));
    if (matches.length !== 1) throw new Error('Expected exactly 1 feed entry for ' + wanted + ', got ' + matches.length);
    const entry = matches[0];
    const rec = entryToRecord(entry, SOURCE);
    // Guardian Life's lightbox links use Blogger's "/s1600-h/" size, which
    // serves an HTML wrapper page rather than the image. The same original at
    // "/s1600/" is the image itself, so point the link there and let the shared
    // pipeline prefer it (it still falls back to the displayed <img src>).
    rec.html = rec.html.replace(/(<a\b[^>]*?\bhref="[^"]*\/)s1600-h\//g, '$1s1600/');
    const slug = slugForEntry(entry);
    const stats = { images: 0, local: 0 };
    const clean = await cleanHtml(rec.html, slug, report, stats);
    const md = td.turndown(clean)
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
      'collections: [' + yamlString(SOURCE.collection) + ']',
      'themes: [' + themesFor(rec.labels).map(yamlString).join(', ') + ']',
      'sourceUrl: ' + yamlString(rec.sourceUrl),
      'importedFrom: guardianlife',
      'bloggerId: ' + yamlString(entry.id.$t),
      '---',
      '',
    ].filter((l) => l !== null).join('\n');
    await fs.writeFile(path.join(POSTS_DIR, slug + '.md'), fm + md + '\n');
    report.posts.push({ slug, title: rec.title, published: rec.published, sourceUrl: rec.sourceUrl, images: stats.images, localImages: stats.local });
    console.log('wrote ' + slug + '.md (' + stats.local + '/' + stats.images + ' images local)');
  }
  await fs.writeFile(REPORT, JSON.stringify(report, null, 2) + '\n');
  for (const b of report.broken) console.log('  BROKEN ' + b.slug + ' ' + b.status + ' ' + b.url + (b.note ? ' (' + b.note + ')' : ''));
}

if (import.meta.url === 'file://' + process.argv[1]) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
