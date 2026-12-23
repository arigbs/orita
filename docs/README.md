# Oríta — Operations & Docs

## Quick start

```bash
npm install
npm run dev       # http://localhost:4321/orita/ (drafts visible, no search index)
npm run build     # Astro + RSS + PNG share cards + Pagefind search -> dist/
npm run preview   # serve dist/ locally
```

Site settings (URL, base path, links, collections and Giscus comments) live in `src/config.ts`.

## Guides

- [Writing & publishing](writing.md) — creating posts, drafts, scheduling, media, embeds, math and sharing
- [Backing up & exporting](backup-and-export.md) — full-repo backups, one-click GitHub Actions export, selective ZIP slices and moving hosts
- [Setup & archive imports](setup-and-imports.md) — GitHub Pages, custom domains, Giscus comments and archive importers
