import type { APIRoute } from 'astro';
import { getPosts } from '../lib/posts';
import { buildFeed } from '../lib/feed';
import { SITE } from '../config';

export const GET: APIRoute = async () => buildFeed(SITE.title + ' — all posts', SITE.description, await getPosts(), '/rss.xml');
