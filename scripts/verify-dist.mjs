#!/usr/bin/env node
// Post-build sanity checks for dist/: required outputs exist and are non-empty,
// every root-relative URL respects the base path, and referenced local files exist.
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const BASE = '/orita';
const errors = [];
const nonEmpty = (p) => { const f = path.join(DIST, p); if (!fs.existsSync(f) || fs.statSync(f).size === 0) errors.push('missing/empty: ' + p); };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(DIST);
const rel = (f) => '/' + path.relative(DIST, f).split(path.sep).join('/');

const posts = fs.readdirSync(path.join(DIST, 'posts'));
for (const p of posts) { nonEmpty('posts/' + p + '/index.html'); nonEmpty('cards/og/' + p + '.png'); nonEmpty('cards/instagram/' + p + '.png'); }
for (const p of ['index.html', 'about/index.html', 'search/index.html', 'themes/index.html', '404.html', 'rss.xml', 'og-default.png',
 'apps/index.html', 'apps/ko-yoruba/index.html', 'apps/ko-yoruba/app.js', 'apps/ko-yoruba/assets/inventory.js',
  'collections/designpages/index.html', 'collections/te-ki-ina-lo-gist/index.html', 'collections/what-if/index.html',
  'collections/designpages/rss.xml', 'collections/te-ki-ina-lo-gist/rss.xml', 'collections/what-if/rss.xml',
  'pagefind/pagefind.js', 'pagefind/pagefind-ui.js', 'pagefind/pagefind-ui.css', 'pagefind/pagefind-entry.json', 'sitemap-index.xml']) nonEmpty(p);
const themes = fs.readdirSync(path.join(DIST, 'themes')).filter((d) => d !== 'index.html');
for (const t of themes) nonEmpty('themes/' + t + '/index.html');

let urlCount = 0;
for (const f of files.filter((f) => /\.(html|xml|css)$/.test(f))) {
  const txt = fs.readFileSync(f, 'utf8');
  const re = /(?:href|src|poster|content)="(\/[^"]*)"|url\((\/[^)]*)\)/g;
  let m;
  while ((m = re.exec(txt))) {
    const u = (m[1] || m[2]).replace(/^['"]|['"]$/g, '');
    if (u.startsWith('//')) continue;
    urlCount++;
    if (!u.startsWith(BASE + '/') && u !== BASE) { errors.push('root link without base in ' + rel(f) + ': ' + u); continue; }
    const local = decodeURIComponent(u.slice(BASE.length).split(/[?#]/)[0]);
    const target = path.join(DIST, local);
    const ok = fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, 'index.html')));
    if (!ok) errors.push('broken local link in ' + rel(f) + ': ' + u);
  }
  if (f.endsWith('.xml') && /<link>https?:\/\/[^<]*<\/link>/.test(txt) && !txt.includes('https://arigbs.github.io/orita/')) errors.push('feed without base URL: ' + rel(f));
}
const home = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
if (!home.includes('Oríta')) errors.push('diacritic Oríta missing from home page');
const pngs = files.filter((f) => f.endsWith('.png') && f.includes('/cards/'));
const sizes = (dir, w, h) => pngs.filter((f) => f.includes('/cards/' + dir + '/')).every((f) => { const b = fs.readFileSync(f); return b.readUInt32BE(16) === w && b.readUInt32BE(20) === h; });
if (!sizes('og', 1200, 630)) errors.push('OG card dimensions wrong');
if (!sizes('instagram', 1080, 1350)) errors.push('Instagram card dimensions wrong');
const media = files.filter((f) => f.includes('/media/posts/')).length;

console.log('posts: ' + posts.length + ', theme pages: ' + themes.length + ', PNG cards: ' + pngs.length + ', local media files: ' + media + ', internal URLs checked: ' + urlCount);
if (errors.length) { console.log(errors.slice(0, 50).join('\n')); console.log(errors.length + ' problem(s)'); process.exit(1); }
console.log('dist verification passed');
