// Renders a test PNG to check that the bundled card fonts cover Yoruba diacritics.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
const root = 'node_modules/@fontsource';
const fonts = [];
for (const s of ['latin', 'latin-ext', 'vietnamese']) {
  fonts.push({ name: 'Newsreader', weight: 600, style: 'normal', data: fs.readFileSync(path.join(root, 'newsreader/files/newsreader-' + s + '-600-normal.woff')) });
  fonts.push({ name: 'IBM Plex Mono', weight: 400, style: 'normal', data: fs.readFileSync(path.join(root, 'ibm-plex-mono/files/ibm-plex-mono-' + s + '-400-normal.woff')) });
}
const text = 'Oríta · ọjà · ẹ̀kọ́ · ṣé · Ìbàdàn · Ọ̀ṣun';
const tree = { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', background: '#F5F1E8', padding: 40, color: '#1A1917' }, children: [
  { type: 'div', props: { style: { fontFamily: 'Newsreader', fontSize: 64 }, children: text } },
  { type: 'div', props: { style: { fontFamily: 'IBM Plex Mono', fontSize: 36, marginTop: 20 }, children: text } },
] } };
const svg = await satori(tree, { width: 1200, height: 300, fonts });
fs.writeFileSync(process.argv[2] || '/tmp/orita-font-test.png', new Resvg(svg).render().asPng());
console.log('ok');
