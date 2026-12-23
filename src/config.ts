// ─────────────────────────────────────────────────────────────────────────────
// Oríta — central site configuration.
// Editable site copy (title, header meaning, tagline, links, collections,
// stream heading, footer note, time zone and accent colour) lives in
// src/data/site.json so it can be edited visually in Pages CMS.
// Moving to a custom domain later? Change SITE.url (and set SITE.base to "")
// here; every link, asset, feed, search index and share card follows.
// ─────────────────────────────────────────────────────────────────────────────

import siteData from './data/site.json' with { type: 'json' };

export const SITE = {
  /** Origin the site is served from (no trailing slash). */
  url: 'https://arigbs.github.io',
  /** Sub-path the site lives under ('' for a custom domain at the root). */
  base: '/orita',
  title: siteData.title,
  /** Header subtitle shown beside the edition date. */
  meaning: siteData.meaning,
  tagline: siteData.tagline,
  description: siteData.description,
  author: siteData.author,
  streamHeading: siteData.streamHeading || 'The stream — all posts, newest first',
  footerNote: siteData.footerNote || 'Static, portable, no trackers',
  lang: 'en',
  /** Time zone used to print post dates and the masthead edition date. */
  timeZone: siteData.timeZone || 'Africa/Lagos',
  links: siteData.links,
} as const;

/**
 * Giscus comments (GitHub Discussions). Comments stay hidden until BOTH
 * repoId and categoryId are filled in — get them from https://giscus.app.
 */
export const GISCUS = {
  repo: 'arigbs/orita',
  repoId: '',
  category: 'General',
  categoryId: '',
  mapping: 'pathname',
  reactionsEnabled: '1',
  inputPosition: 'top',
  theme: 'light',
  lang: 'en',
} as const;

export type CollectionName = 'DesignPages' | 'te-ki-ina-lo-gist' | 'What if!';

export interface CollectionMeta {
  name: CollectionName;
  slug: string;
  color: string;
  kicker: string;
  intro: string;
}

export const COLLECTIONS: CollectionMeta[] = siteData.collections as CollectionMeta[];

export const ACCENT = siteData.accentColor || '#B4432C';
export const UNCOLLECTED_COLOR = '#D5CEC0';

/** Prefix a site-relative path with the base path. url('/posts/x/') -> '/orita/posts/x/' */
export function url(path = '/'): string {
  const p = path.startsWith('/') ? path : '/' + path;
  return (SITE.base + p).replace(/\/{2,}/g, '/');
}

/** Absolute URL for a site-relative path (for feeds, Open Graph, sharing). */
export function absoluteUrl(path = '/'): string {
  return SITE.url + url(path);
}

export function collectionByName(name: string): CollectionMeta | undefined {
  return COLLECTIONS.find((c) => c.name === name);
}
