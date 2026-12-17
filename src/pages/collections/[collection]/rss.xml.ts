import type { APIRoute } from 'astro';
import { getCollectionPosts } from '../../../lib/posts';
import { buildFeed } from '../../../lib/feed';
import { COLLECTIONS, SITE } from '../../../config';

export function getStaticPaths() {
  return COLLECTIONS.map((c) => ({ params: { collection: c.slug }, props: { meta: c } }));
}

export const GET: APIRoute = async ({ props }) => {
  const meta = (props as any).meta;
  return buildFeed(SITE.title + ' — ' + meta.name, meta.intro, await getCollectionPosts(meta.name), '/collections/' + meta.slug + '/rss.xml');
};
