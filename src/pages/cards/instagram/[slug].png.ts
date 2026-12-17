import type { APIRoute } from 'astro';
import { getPosts, type Post } from '../../../lib/posts';
import { renderPostCard } from '../../../lib/cards';

export async function getStaticPaths() {
  return (await getPosts()).map((post) => ({ params: { slug: post.id }, props: { post } }));
}

export const GET: APIRoute = async ({ props }) =>
  new Response(await renderPostCard((props as { post: Post }).post, 'instagram'), { headers: { 'Content-Type': 'image/png' } });
