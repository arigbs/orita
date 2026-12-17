import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE, COLLECTIONS, collectionByName, type CollectionMeta } from '../config';

export type Post = CollectionEntry<'posts'>;

const BUILD_TIME = Date.now();

/** A post is live when it is not a draft (in production) and its date is not in the future. */
export function isLive(p: Post): boolean {
  if (p.data.draft && import.meta.env.PROD) return false;
  return p.data.date.getTime() <= BUILD_TIME;
}

let cache: Post[] | null = null;
/** All live posts, newest first. */
export async function getPosts(): Promise<Post[]> {
  if (cache) return cache;
  const all = await getCollection('posts');
  cache = all.filter(isLive).sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  return cache;
}

export function primaryCollection(p: Post): CollectionMeta | undefined {
  const c = p.data.collections?.[0];
  return c ? collectionByName(c) : undefined;
}

export function postPath(p: Post): string {
  return '/posts/' + p.id + '/';
}

export function themeSlug(theme: string): string {
  return (
    theme
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'theme'
  );
}

export function themePath(theme: string): string {
  return '/themes/' + themeSlug(theme) + '/';
}

export interface ThemeGroup { name: string; slug: string; posts: Post[] }

export async function getThemes(): Promise<ThemeGroup[]> {
  const posts = await getPosts();
  const map = new Map<string, ThemeGroup>();
  for (const p of posts) {
    for (const t of p.data.themes ?? []) {
      const slug = themeSlug(t);
      if (!map.has(slug)) map.set(slug, { name: t, slug, posts: [] });
      const g = map.get(slug)!;
      if (!g.posts.includes(p)) g.posts.push(p);
    }
  }
  return [...map.values()].sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));
}

export async function getCollectionPosts(name: string): Promise<Post[]> {
  return (await getPosts()).filter((p) => p.data.collections?.includes(name as any));
}

/** Plain-text version of a post body (for excerpts, feeds, reading time). */
export function plainText(p: Post): string {
  const body = p.body ?? '';
  return body
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~|`)/g, '')
    .replace(/\\([\\`*_{}\[\]()#+\-.!$>|])/g, '$1')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

export function excerpt(p: Post, max = 240): string {
  if (p.data.summary) return p.data.summary;
  const t = plainText(p);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\-–—\s]+$/, '') + '…';
}

export function readingMinutes(p: Post): number {
  const words = plainText(p).split(' ').filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: SITE.timeZone });
}

export function isoDate(d: Date): string {
  return d.toISOString();
}

export { COLLECTIONS };
