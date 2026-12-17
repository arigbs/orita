// Shared, deterministic plain-text extraction used by the Blogger verifier.
// Both the raw Blogger HTML and the rendered Markdown are reduced to plain
// text with the exact same rules, so any difference is a real content change.
import * as cheerio from 'cheerio';

const BLOCK = 'address,article,aside,blockquote,dd,div,dl,dt,figcaption,figure,footer,h1,h2,h3,h4,h5,h6,header,hr,li,main,nav,ol,p,pre,section,table,tbody,td,tfoot,th,thead,tr,ul,br,iframe,img,video,audio,object,embed,center';

export function htmlToPlainText(html) {
  const $ = cheerio.load('<root>' + html + '</root>', null, false);
  $('script,style,noscript,template').remove();
  $(BLOCK).each((_, el) => {
    $(el).before(' ');
    $(el).after(' ');
  });
  return normalizeText($('root').text());
}

export function normalizeText(s) {
  return s
    .normalize('NFC')
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ')
    .replace(/[\u200C\u200D\u2060]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokens(s) {
  return s ? s.split(' ') : [];
}
