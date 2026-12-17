// ─────────────────────────────────────────────────────────────────────────────
// Oríta — central site configuration.
// Moving to a custom domain later? Change SITE.url (and set SITE.base to "")
// here; every link, asset, feed, search index and share card follows.
// ─────────────────────────────────────────────────────────────────────────────

export const SITE = {
  /** Origin the site is served from (no trailing slash). */
  url: 'https://arigbs.github.io',
  /** Sub-path the site lives under ('' for a custom domain at the root). */
  base: '/orita',
  title: 'Oríta',
  /** Yoruba: crossroads, a meeting point. */
  meaning: 'Yoruba for crossroads — a meeting point',
  tagline: 'A crossroads of design, technology and speculation',
  description:
    'Oríta is the publishing home of Ayodele Arigbabu: DesignPages, te-ki-ina-lo-gist, What if! and occasional musings, meeting at one crossroads.',
  author: 'Ayodele Arigbabu',
  lang: 'en',
  /** Time zone used to print post dates. */
  timeZone: 'Africa/Lagos',
  links: {
    metapunkt: { label: 'Metapunkt', href: 'https://metapunkt.org' },
    dadaUniverse: { label: 'Dada Universe', href: 'https://github.com/arigbs' },
    source: { label: 'Source on GitHub', href: 'https://github.com/arigbs/orita' },
  },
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

export const COLLECTIONS: CollectionMeta[] = [
  {
    name: 'DesignPages',
    slug: 'designpages',
    color: '#8C4A2F',
    kicker: 'Architecture · Urbanism · Spatial design',
    intro:
      'Architecture, urbanism and spatial design — from the DesignPages archive (2006 onward) to LAGOS_2060 and the cities still to be imagined.',
  },
  {
    name: 'te-ki-ina-lo-gist',
    slug: 'te-ki-ina-lo-gist',
    color: '#2B5B64',
    kicker: 'AI · Creative tech · Open tools',
    intro:
      'Notes from the workbench of a creative technologist: AI, creative technology, Godot, and open-source tooling.',
  },
  {
    name: 'What if!',
    slug: 'what-if',
    color: '#B4432C',
    kicker: 'Artistic research · Speculation · Works in progress',
    intro:
      'Artistic research, speculation and works in progress — questions asked out loud before they have answers.',
  },
];

export const ACCENT = '#B4432C';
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
