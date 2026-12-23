// Build-time Editorial Broadsheet share cards (satori -> SVG -> resvg -> PNG).
// Fonts are bundled from @fontsource (latin + latin-ext + vietnamese subsets),
// which together cover Yoruba letters and tone marks: í ọ ẹ ṣ ọ́ ẹ̀ …
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { SITE, ACCENT, UNCOLLECTED_COLOR } from '../config';
import { type Post, primaryCollection, excerpt, formatDate } from './posts';

const PAPER = '#F5F1E8';
const LINEN = '#ECE6D8';
const INK = '#1A1917';
const MUTED = '#5E5A52';
const RULE = '#D5CEC0';
const LATERITE = ACCENT;

type Weight = 400 | 500 | 600 | 700;
const SUBSETS = ['latin', 'latin-ext', 'vietnamese'];
const FONT_SPECS: { name: string; pkg: string; file: string; weight: Weight; style?: 'normal' | 'italic' }[] = [
  { name: 'Newsreader', pkg: 'newsreader', file: 'newsreader', weight: 600 },
  { name: 'Newsreader', pkg: 'newsreader', file: 'newsreader', weight: 700 },
  { name: 'Newsreader', pkg: 'newsreader', file: 'newsreader', weight: 400, style: 'italic' },
  { name: 'Source Serif 4', pkg: 'source-serif-4', file: 'source-serif-4', weight: 400 },
  { name: 'IBM Plex Mono', pkg: 'ibm-plex-mono', file: 'ibm-plex-mono', weight: 400 },
  { name: 'IBM Plex Mono', pkg: 'ibm-plex-mono', file: 'ibm-plex-mono', weight: 500 },
];

let fontCache: any[] | null = null;
function loadFonts() {
  if (fontCache) return fontCache;
  const root = path.join(process.cwd(), 'node_modules', '@fontsource');
  fontCache = [];
  for (const spec of FONT_SPECS) {
    for (const subset of SUBSETS) {
      const style = spec.style ?? 'normal';
      const p = path.join(root, spec.pkg, 'files', spec.file + '-' + subset + '-' + spec.weight + '-' + style + '.woff');
      if (fs.existsSync(p)) fontCache.push({ name: spec.name, data: fs.readFileSync(p), weight: spec.weight, style });
    }
  }
  return fontCache;
}

// Minimal hyperscript for satori's element objects.
function h(type: string, style: Record<string, any>, ...children: any[]): any {
  const kids = children.flat().filter((c) => c !== null && c !== undefined && c !== false);
  return { type, props: { style, children: kids.length === 1 ? kids[0] : kids } };
}

function clip(s: string, n: number) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 12)).replace(/[\s,;:.\-–—]+$/, '') + '…';
}

function titleSize(len: number, base: number) {
  if (len <= 40) return base;
  if (len <= 70) return Math.round(base * 0.84);
  if (len <= 110) return Math.round(base * 0.7);
  return Math.round(base * 0.58);
}

async function toPng(tree: any, width: number, height: number) {
  const svg = await satori(tree, { width, height, fonts: loadFonts() });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng();
  return new Uint8Array(png);
}

function masthead(accent: string, label: string, scale = 1) {
  return h('div', { display: 'flex', flexDirection: 'column', width: '100%' },
    h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%' },
      h('div', { fontFamily: 'Newsreader', fontWeight: 700, fontSize: 46 * scale, color: INK, letterSpacing: -1, lineHeight: 1 }, SITE.title),
      h('div', { display: 'flex', fontFamily: 'IBM Plex Mono', fontWeight: 500, fontSize: 18 * scale, color: label ? accent : MUTED, letterSpacing: 2, textTransform: 'uppercase' }, label || SITE.meaning),
    ),
    h('div', { display: 'flex', marginTop: 14 * scale, height: 3, width: '100%', backgroundColor: INK }),
    h('div', { display: 'flex', marginTop: 3, height: 1, width: '100%', backgroundColor: INK }),
  );
}

export async function renderPostCard(post: Post, format: 'og' | 'instagram') {
  const coll = primaryCollection(post);
  const accent = coll?.color ?? LATERITE;
  const label = coll?.name ?? '';
  const themes = (post.data.themes ?? []).slice(0, 3).map((t) => '#' + t).join('  ');
  const date = formatDate(post.data.date);
  const rawTitle = post.data.title || 'Untitled';

  if (format === 'og') {
    const title = clip(rawTitle, 150);
    return toPng(
      h('div', { display: 'flex', width: '100%', height: '100%', backgroundColor: PAPER },
        h('div', { display: 'flex', width: 14, height: '100%', backgroundColor: coll ? accent : UNCOLLECTED_COLOR }),
        h('div', { display: 'flex', flexDirection: 'column', flex: 1, padding: '48px 60px 44px 56px' },
          masthead(accent, label),
          h('div', { display: 'flex', flex: 1, alignItems: 'center' },
            h('div', { display: 'flex', fontFamily: 'Newsreader', fontWeight: 600, fontSize: titleSize(title.length, 76), lineHeight: 1.08, color: INK, letterSpacing: -0.5 }, title),
          ),
          h('div', { display: 'flex', height: 1, width: '100%', backgroundColor: RULE, marginBottom: 16 }),
          h('div', { display: 'flex', justifyContent: 'space-between', fontFamily: 'IBM Plex Mono', fontSize: 20, color: MUTED },
            h('div', { display: 'flex' }, date + '  ·  ' + SITE.author),
            h('div', { display: 'flex', color: accent }, themes),
          ),
        ),
      ),
      1200, 630,
    );
  }

  const title = clip(rawTitle, 170);
  const deck = clip(excerpt(post, 400), 260);
  return toPng(
    h('div', { display: 'flex', width: '100%', height: '100%', backgroundColor: PAPER },
    h('div', { display: 'flex', flexDirection: 'column', flex: 1, padding: '64px 72px 56px' },
      masthead(accent, label, 1.3),
      h('div', { display: 'flex', marginTop: 56, width: 96, height: 10, backgroundColor: coll ? accent : INK }),
      h('div', { display: 'flex', marginTop: 28, fontFamily: 'IBM Plex Mono', fontSize: 26, color: MUTED, letterSpacing: 1 }, date),
      h('div', { display: 'flex', marginTop: 20, fontFamily: 'Newsreader', fontWeight: 600, fontSize: titleSize(title.length, 96), lineHeight: 1.05, color: INK, letterSpacing: -1 }, title),
      h('div', { display: 'flex', marginTop: 36, fontFamily: 'Source Serif 4', fontSize: 32, lineHeight: 1.45, color: INK }, deck),
      h('div', { display: 'flex', flex: 1 }),
      themes ? h('div', { display: 'flex', fontFamily: 'IBM Plex Mono', fontSize: 26, color: accent, marginBottom: 24 }, themes) : null,
      h('div', { display: 'flex', height: 1, width: '100%', backgroundColor: RULE, marginBottom: 22 }),
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'IBM Plex Mono', fontSize: 24, color: MUTED },
        h('div', { display: 'flex' }, SITE.author),
        h('div', { display: 'flex', fontFamily: 'Newsreader', fontStyle: 'italic', fontWeight: 400, fontSize: 30, color: INK }, (SITE.url + SITE.base).replace(/^https?:\/\//, '')),
      ),
    ),
    ),
    1080, 1350,
  );
}

export async function renderSiteCard() {
  return toPng(
    h('div', { display: 'flex', width: '100%', height: '100%', backgroundColor: PAPER },
    h('div', { display: 'flex', flexDirection: 'column', flex: 1, padding: '56px 64px' },
      h('div', { display: 'flex', fontFamily: 'IBM Plex Mono', fontSize: 22, color: MUTED, letterSpacing: 2, textTransform: 'uppercase' }, SITE.meaning),
      h('div', { display: 'flex', marginTop: 12, height: 3, width: '100%', backgroundColor: INK }),
      h('div', { display: 'flex', marginTop: 3, height: 1, width: '100%', backgroundColor: INK }),
      h('div', { display: 'flex', flex: 1, flexDirection: 'column', justifyContent: 'center' },
        h('div', { display: 'flex', fontFamily: 'Newsreader', fontWeight: 700, fontSize: 180, color: INK, letterSpacing: -4, lineHeight: 1 }, SITE.title),
        h('div', { display: 'flex', marginTop: 18, fontFamily: 'Newsreader', fontStyle: 'italic', fontWeight: 400, fontSize: 40, color: MUTED }, SITE.tagline),
      ),
      h('div', { display: 'flex', gap: 28, fontFamily: 'IBM Plex Mono', fontWeight: 500, fontSize: 24 },
        h('div', { display: 'flex', color: '#8C4A2F' }, 'DesignPages'),
        h('div', { display: 'flex', color: '#2B5B64' }, 'te-ki-ina-lo-gist'),
        h('div', { display: 'flex', color: LATERITE }, 'What if!'),
        h('div', { display: 'flex', color: MUTED, marginLeft: 'auto' }, SITE.author),
      ),
    ),
    ),
    1200, 630,
  );
}
export { LINEN };
