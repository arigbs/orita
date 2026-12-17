import rss from '@astrojs/rss';
import { SITE, url } from '../config';
import { type Post, postPath, excerpt, primaryCollection } from './posts';

export function buildFeed(title: string, description: string, posts: Post[], selfPath: string) {
  return rss({
    title,
    description,
    site: SITE.url + url('/'),
    trailingSlash: true,
    items: posts.map((p) => ({
      title: p.data.title || 'Untitled',
      pubDate: p.data.date,
      link: SITE.url + url(postPath(p)),
      description: excerpt(p, 400),
      categories: [...(p.data.collections ?? []), ...(p.data.themes ?? [])],
      author: SITE.author,
      enclosure: { url: SITE.url + url('/cards/og/' + p.id + '.png'), type: 'image/png', length: 0 },
    })),
    customData: '<language>en</language><atom:link href="' + SITE.url + url(selfPath) + '" rel="self" type="application/rss+xml" />',
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
  });
}
export { primaryCollection };
