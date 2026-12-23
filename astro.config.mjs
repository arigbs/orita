// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import { SITE } from './src/config.ts';
import rehypeBasePath from './src/lib/rehype-base-path.mjs';
import rehypeArchiveMedia from './src/lib/rehype-archive-media.mjs';
import rehypeInlineFigures from './src/lib/rehype-inline-figures.mjs';

export default defineConfig({
  site: SITE.url,
  base: SITE.base || undefined,
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [mdx(), sitemap()],
  markdown: {
    // SmartyPants is off so archived text is rendered exactly as written
    // (scripts/verify-blogger-import.mjs checks the same pipeline).
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeRaw, rehypeKatex, rehypeArchiveMedia, rehypeInlineFigures, [rehypeBasePath, { base: SITE.base }]],
      smartypants: false,
    }),
    shikiConfig: { theme: 'github-light', wrap: false },
  },
  vite: {
    ssr: { external: ['@resvg/resvg-js'] },
    optimizeDeps: { exclude: ['@resvg/resvg-js'] },
  },
});
