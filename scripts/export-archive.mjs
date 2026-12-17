#!/usr/bin/env node
// Selective, self-contained backup export for Oríta.
//
//   npm run export                                   # everything (drafts excluded)
//   npm run export -- --collection DesignPages
//   npm run export -- --collection te-ki-ina-lo-gist --from 2009 --to 2010
//   npm run export -- --theme Design --include-drafts --out /tmp/design.zip
//
// The ZIP holds posts/ (exact Markdown/MDX sources), media/ (the local media those
// posts use), manifest.json and README.txt. ZIP writing uses only Node built-ins
// (zlib), so it behaves the same on Windows, macOS and Linux without the `zip` CLI.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POSTS_DIR = path.join(ROOT, 'src', 'content', 'posts');
const PUBLIC_DIR = path.join(ROOT, 'public');
const COLLECTIONS = ['DesignPages', 'te-ki-ina-lo-gist', 'What if!'];

const HELP = `Usage: npm run export -- [options]

  --collection <name>   all (default) | ${COLLECTIONS.join(' | ')} | uncollected
  --theme <tag>         only posts carrying this #theme (case-insensitive)
  --from <date>         inclusive start: YYYY, YYYY-MM or YYYY-MM-DD
  --to <date>           inclusive end:   YYYY, YYYY-MM or YYYY-MM-DD
  --include-drafts      also export posts with draft: true (excluded by default)
  --out <path>          output .zip (default exports/orita-backup-<slice>-<YYYY-MM-DD>.zip)
  -h, --help            show this help
`;

function fail(msg) {
  console.error(`export: ${msg}`);
  process.exit(1);
}

// ---------- CLI ----------
let args;
try {
  ({ values: args } = parseArgs({
    options: {
      collection: { type: 'string', default: 'all' },
      theme: { type: 'string' },
      from: { type: 'string' },
      to: { type: 'string' },
      'include-drafts': { type: 'boolean', default: false },
      out: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
    allowPositionals: false,
  }));
} catch (e) {
  fail(`${e.message}\n\n${HELP}`);
}
if (args.help) {
  process.stdout.write(HELP);
  process.exit(0);
}

const collectionInput = (args.collection ?? 'all').trim() || 'all';
const collectionChoices = ['all', ...COLLECTIONS, 'uncollected'];
const collection = collectionChoices.find((c) => c.toLowerCase() === collectionInput.toLowerCase());
if (!collection) fail(`unknown collection "${collectionInput}". Choose one of: ${collectionChoices.join(', ')}`);

const theme = args.theme?.trim().replace(/^#/, '') || null;

// Date bounds -> comparable YYYY-MM-DD strings (start of period for --from, end for --to)
function bound(value, which) {
  if (value == null || value.trim() === '') return null;
  const v = value.trim();
  let m;
  if ((m = v.match(/^(\d{4})$/))) return which === 'from' ? `${m[1]}-01-01` : `${m[1]}-12-31`;
  if ((m = v.match(/^(\d{4})-(\d{2})$/))) {
    const mo = Number(m[2]);
    if (mo < 1 || mo > 12) fail(`invalid --${which} "${v}"`);
    const last = new Date(Date.UTC(Number(m[1]), mo, 0)).getUTCDate();
    return which === 'from' ? `${m[1]}-${m[2]}-01` : `${m[1]}-${m[2]}-${String(last).padStart(2, '0')}`;
  }
  if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/))) {
    const d = new Date(`${v}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) fail(`invalid --${which} "${v}"`);
    return v;
  }
  fail(`invalid --${which} "${v}" (use YYYY, YYYY-MM or YYYY-MM-DD)`);
}
const from = bound(args.from, 'from');
const to = bound(args.to, 'to');
if (from && to && from > to) fail(`--from ${args.from} is after --to ${args.to}`);
const includeDrafts = Boolean(args['include-drafts']);

// ---------- Posts ----------
function splitFrontmatter(text, file) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!m) fail(`${file}: no YAML frontmatter`);
  return m[1];
}

// Calendar day as written in the frontmatter (keeps the author's own timezone/day).
function calendarDay(rawFm, parsed) {
  const line = rawFm.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})/m);
  if (line) return line[1];
  const d = parsed instanceof Date ? parsed : new Date(parsed);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

const posts = [];
for (const file of fs.readdirSync(POSTS_DIR).sort()) {
  if (!/\.(md|mdx)$/i.test(file)) continue;
  const text = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
  const rawFm = splitFrontmatter(text, file);
  const fm = YAML.parse(rawFm) ?? {};
  const slug = file.replace(/\.(md|mdx)$/i, '');
  const collections = Array.isArray(fm.collections) ? fm.collections : [];
  const themes = Array.isArray(fm.themes) ? fm.themes : [];
  const draft = fm.draft === true;
  const day = calendarDay(rawFm, fm.date);

  if (draft && !includeDrafts) continue;
  if (collection === 'uncollected' && collections.length > 0) continue;
  if (collection !== 'all' && collection !== 'uncollected' && !collections.includes(collection)) continue;
  if (theme && !themes.some((t) => String(t).replace(/^#/, '').toLowerCase() === theme.toLowerCase())) continue;
  if (from && (!day || day < from)) continue;
  if (to && (!day || day > to)) continue;

  posts.push({ file, slug, text, fm, collections, themes, draft, day });
}
posts.sort((a, b) => (a.day ?? '').localeCompare(b.day ?? '') || a.slug.localeCompare(b.slug));

// ---------- Media ----------
function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (entry.isFile()) out.push(p);
  }
  return out;
}

// Returns a path relative to public/ (e.g. "media/posts/x/01.jpg") or null if not a local public file.
function toPublicRel(ref) {
  let r = ref.trim();
  try { r = decodeURI(r); } catch {}
  r = r.replace(/[?#].*$/, '');
  r = r.replace(/^https?:\/\/[^/]+/i, '');
  r = r.replace(/^\/+/, '');
  r = r.replace(/^orita\//, ''); // site base path, if ever written explicitly
  if (!r.startsWith('media/')) return null;
  const abs = path.resolve(PUBLIC_DIR, r);
  if (!abs.startsWith(PUBLIC_DIR + path.sep)) return null;
  return path.relative(PUBLIC_DIR, abs).split(path.sep).join('/');
}

const mediaSet = new Set(); // public-relative paths
const missingMedia = [];
for (const post of posts) {
  const refs = new Set();
  if (typeof post.fm.heroImage === 'string') refs.add(post.fm.heroImage);
  for (const m of post.text.matchAll(/(?:^|[\s"'(<=\[])((?:\/|\.\.?\/)?(?:orita\/)?media\/[^\s"'<>)\]}]+)/g)) refs.add(m[1]);

  const own = new Set();
  const folders = new Set();
  // The post's own media folder always travels with it.
  const ownDir = path.join(PUBLIC_DIR, 'media', 'posts', post.slug);
  if (fs.existsSync(ownDir)) folders.add(path.posix.join('media', 'posts', post.slug));

  for (const ref of refs) {
    const rel = toPublicRel(ref);
    if (!rel) continue;
    const abs = path.join(PUBLIC_DIR, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) {
      folders.add(rel.replace(/\/$/, ''));
    } else if (fs.existsSync(abs)) {
      own.add(rel);
      const parent = path.posix.dirname(rel);
      // sibling files come along when the post references a file in a post media folder
      if (parent.startsWith('media/posts/') && parent !== 'media/posts') folders.add(parent);
    } else if (!/your-slug/.test(rel)) {
      missingMedia.push(`${post.slug}: ${ref}`);
    }
  }
  for (const folder of folders) {
    for (const f of walk(path.join(PUBLIC_DIR, folder))) own.add(path.relative(PUBLIC_DIR, f).split(path.sep).join('/'));
  }
  for (const rel of own) mediaSet.add(rel);
  post.mediaFiles = [...own].sort(); // zip paths mirror public/: media/posts/...
}
const mediaFiles = [...mediaSet].sort();

// ---------- Minimal ZIP writer (deflate, UTF-8 names) ----------
function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}
function makeZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const data = e.data;
    const comp = zlib.deflateRawSync(data, { level: 9 });
    const crc = zlib.crc32(data) >>> 0;
    const { time, date } = dosDateTime(e.mtime ?? new Date());
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 file names
    lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(time, 10);
    lh.writeUInt16LE(date, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, name, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(0x0314, 4); // made by Unix, spec 2.0
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(time, 12);
    ch.writeUInt16LE(date, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, name);
    offset += lh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// ---------- Output ----------
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
const sliceParts = [slugify(collection)];
if (theme) sliceParts.push(`theme-${slugify(theme)}`);
if (args.from?.trim()) sliceParts.push(`from-${slugify(args.from)}`);
if (args.to?.trim()) sliceParts.push(`to-${slugify(args.to)}`);
if (includeDrafts) sliceParts.push('with-drafts');
const slice = sliceParts.join('_');

let outPath = args.out?.trim()
  ? path.resolve(args.out.trim())
  : path.join(ROOT, 'exports', `orita-backup-${slice}-${today}.zip`);
if (!outPath.toLowerCase().endsWith('.zip')) outPath += '.zip';
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const manifest = {
  generator: 'Oríta export (scripts/export-archive.mjs)',
  exportedAt: now.toISOString(),
  filters: {
    collection,
    theme,
    from: args.from?.trim() || null,
    to: args.to?.trim() || null,
    includeDrafts,
  },
  postCount: posts.length,
  mediaFileCount: mediaFiles.length,
  posts: posts.map((p) => ({
    slug: p.slug,
    file: p.file,
    title: p.fm.title ?? null,
    date: p.fm.date instanceof Date ? p.fm.date.toISOString().slice(0, 10) : (p.fm.date ?? null),
    collections: p.collections,
    themes: p.themes,
    draft: p.draft,
    sourceUrl: p.fm.sourceUrl ?? null,
    mediaFiles: p.mediaFiles,
  })),
  mediaFiles,
};

const readme = `Oríta backup export (${today}) — slice: ${slice}
posts/         the post sources (Markdown/MDX with YAML frontmatter), exactly as in src/content/posts/
media/posts/   the local images and media used by those posts, exactly as in public/media/posts/
manifest.json  export time, filters used, counts, and per-post metadata (title, date, collections, themes, source, media)
To restore, copy posts/ into src/content/posts/ and media/ into public/media/ of the Oríta repository.
`;

const entries = [];
for (const p of posts) {
  const abs = path.join(POSTS_DIR, p.file);
  entries.push({ name: `posts/${p.file}`, data: fs.readFileSync(abs), mtime: fs.statSync(abs).mtime });
}
for (const rel of mediaFiles) {
  const abs = path.join(PUBLIC_DIR, rel);
  entries.push({ name: rel, data: fs.readFileSync(abs), mtime: fs.statSync(abs).mtime });
}
entries.push({ name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8'), mtime: now });
entries.push({ name: 'README.txt', data: Buffer.from(readme, 'utf8'), mtime: now });

fs.writeFileSync(outPath, makeZip(entries));
const size = fs.statSync(outPath).size;
const human = size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(2)} MB` : `${(size / 1024).toFixed(1)} KB`;

console.log(`Oríta backup [${slice}]: ${posts.length} post${posts.length === 1 ? '' : 's'}, ${mediaFiles.length} media file${mediaFiles.length === 1 ? '' : 's'}`);
console.log(`  -> ${path.relative(process.cwd(), outPath) || outPath} (${human}, ${size} bytes)`);
if (posts.length === 0) console.log('  note: no posts matched these filters.');
for (const m of missingMedia) console.warn(`  warning: referenced media not found locally — ${m}`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `zip=${outPath}\nname=${path.basename(outPath)}\nposts=${posts.length}\nmedia=${mediaFiles.length}\n`);
}
