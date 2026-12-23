import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    summary: z.string().optional(),
    collections: z.array(z.enum(['DesignPages', 'te-ki-ina-lo-gist', 'What if!'])).optional().default([]),
    themes: z.array(z.string()).optional().default([]),
    draft: z.boolean().optional().default(false),
    comments: z.boolean().optional().default(true),
    sourceUrl: z.string().url().optional(),
    heroImage: z.string().optional(),
    heroCaption: z.string().optional(),
    cardImage: z.string().optional(),
    // provenance written by scripts/import-blogger.mjs
    importedFrom: z.string().optional(),
    bloggerId: z.string().optional(),
  }),
});

const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '**/*.md' }),
  schema: z.object({
    kicker: z.string(),
    title: z.string(),
    deck: z.string(),
  }),
});

export const collections = { posts, pages };
