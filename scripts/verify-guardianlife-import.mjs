#!/usr/bin/env node
// Oríta — verifier for the Guardian Life imports.
//
// Checks every "importedFrom: guardianlife" Markdown post against the raw
// Guardian Life Blogger JSON feed (default ../guardianlife/all.json), with the
// same rules and the same remark/rehype rendering pipeline as
// scripts/verify-blogger-import.mjs:
//   * exact title match
//   * exact publication date match (string and instant)
//   * collection DesignPages, sourceUrl = the exact Guardian Life article URL
//   * themes match the feed labels minus magazine edition labels (/^Edition\s+\d+/)
//   * normalized plain-text body fidelity, token for token
//   * image count, and existence of every locally stored image file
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
import { entryToRecord, slugForEntry } from './import-blogger.mjs';
import { ARTICLES, SOURCE, loadGuardianLifeEntries, themesFor } from './import-guardianlife.mjs';
import { htmlToPlainText, tokens } from './lib/plaintext.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const PUBLIC_DIR = path.join(ROOT, 'public');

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
  const feedArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const entries = await loadGuardianLifeEntries(feedArg ? path.resolve(feedArg) : undefined);
  const files = (await fs.readdir(POSTS_DIR)).filter((f) => f.endsWith('.md'));
  const byId = new Map();
  for (const f of files) {
    const txt = await fs.readFile(path.join(POSTS_DIR, f), 'utf8');
    const { data, body } = splitFrontmatter(txt);
    if (data.importedFrom === 'guardianlife') byId.set(data.bloggerId, { file: f, data, body });
  }

  const summary = { posts: 0, pass: 0, fail: 0, imagesExpected: 0, imagesLocal: 0, imagesBrokenUpstream: [], results: [] };
  const failures = [];
  const seen = new Set();

  for (const wanted of ARTICLES) {
    summary.posts++;
    const matches = entries.filter((e) => (e.link || []).some((l) => l.rel === 'alternate' && l.href === wanted));
    if (matches.length !== 1) { summary.fail++; failures.push({ title: wanted, problems: ['feed entries found: ' + matches.length] }); continue; }
    const entry = matches[0];
    const rec = entryToRecord(entry, SOURCE);
    const post = byId.get(entry.id.$t);
    if (!post) { summary.fail++; failures.push({ title: rec.title, problems: ['MISSING: no imported Markdown file'] }); continue; }
    seen.add(entry.id.$t);
    const problems = [];
    if (post.file !== slugForEntry(entry) + '.md') problems.push('SLUG mismatch: ' + post.file);
    if (post.data.title !== rec.title) problems.push('TITLE mismatch: expected ' + JSON.stringify(rec.title) + ' got ' + JSON.stringify(post.data.title));
    const d = post.data.date;
    if (String(d) !== rec.published || new Date(d).getTime() !== new Date(rec.published).getTime()) problems.push('DATE mismatch: expected ' + rec.published + ' got ' + d);
    if (!Array.isArray(post.data.collections) || post.data.collections[0] !== SOURCE.collection) problems.push('COLLECTION mismatch');
    if (post.data.sourceUrl !== wanted || rec.sourceUrl !== wanted) problems.push('SOURCE URL mismatch');
    if (JSON.stringify(post.data.themes || []) !== JSON.stringify(themesFor(rec.labels))) problems.push('LABELS/THEMES mismatch');
    const expected = tokens(htmlToPlainText(rec.html));
    const rendered = await renderMarkdown(post.body);
    const actual = tokens(htmlToPlainText(rendered));
    if (expected.join(' ') !== actual.join(' ')) {
      const fd = firstDiff(expected, actual);
      problems.push('TEXT mismatch at token ' + fd.index + ' (expected ' + expected.length + ' tokens, got ' + actual.length + ')\n      expected: ' + fd.expected + '\n      actual:   ' + fd.actual);
    }
    const $src = cheerio.load(rec.html);
    const $out = cheerio.load(rendered);
    const expectedImgs = $src('img').length;
    const outImgs = $out('img').toArray();
    summary.imagesExpected += expectedImgs;
    let local = 0;
    if (outImgs.length !== expectedImgs) problems.push('IMAGE COUNT mismatch: expected ' + expectedImgs + ' got ' + outImgs.length);
    for (const img of outImgs) {
      const s = $out(img).attr('src') || '';
      if (s.startsWith('/media/')) {
        const p = path.join(PUBLIC_DIR, s);
        if (!existsSync(p) || statSync(p).size === 0) problems.push('LOCAL IMAGE missing: ' + s);
        else { summary.imagesLocal++; local++; }
      } else if ($out(img).attr('data-broken-upstream')) {
        summary.imagesBrokenUpstream.push({ post: post.file, url: s });
      } else {
        problems.push('IMAGE not localised and not marked broken: ' + s);
      }
    }
    const res = { file: post.file, title: rec.title, published: rec.published, tokens: expected.length, images: expectedImgs, localImages: local, ok: !problems.length };
    summary.results.push(res);
    if (problems.length) { summary.fail++; failures.push({ file: post.file, title: rec.title, problems }); }
    else { summary.pass++; console.log('PASS ' + post.file + ' — ' + JSON.stringify(rec.title) + ' — ' + rec.published + ' (' + expected.length + ' tokens, ' + local + '/' + expectedImgs + ' images local)'); }
  }
  for (const [id, p] of byId) if (!seen.has(id)) { summary.fail++; failures.push({ id, file: p.file, problems: ['UNEXPECTED guardianlife post not in the article list'] }); }

  for (const f of failures) {
    console.log('FAIL ' + (f.file || f.title) + ' — ' + JSON.stringify(f.title || ''));
    for (const p of f.problems) console.log('    ' + p);
  }
  console.log('\nGuardian Life import verification');
  console.log('  Total: ' + summary.pass + '/' + summary.posts + ' passed (title, date, collection, source URL, labels, text, images)');
  console.log('  Images: ' + summary.imagesExpected + ' in source, ' + summary.imagesLocal + ' stored locally, ' + summary.imagesBrokenUpstream.length + ' broken upstream');
  for (const b of summary.imagesBrokenUpstream) console.log('    broken upstream: ' + b.url + ' (' + b.post + ')');
  await fs.writeFile(path.join(ROOT, 'scripts/guardianlife-verify-report.json'), JSON.stringify({ ...summary, failures }, null, 2) + '\n');
  process.exit(summary.fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
