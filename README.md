# Oríta

*Oríta* is Yoruba for **crossroads — a meeting point**. This repository is a portable static publishing platform for Ayodele Arigbabu's writing covering design, architecture, creative technology and artistic research, built with [Astro](https://astro.build) into plain HTML. The platform also archives his past writing on design for The Guardian Life magazine, his early blogging on creative technology and will grow from there with new posts and musings on those subjects.

**Live site:** https://arigbs.github.io/orita/

## Collections

- **DesignPages** — architecture, design and urbanism writing
- **te-ki-ina-lo-gist** — creative technology and experimental systems
- **What if!** — speculative essays and ideas
- **Uncollected musings** — occasional pieces outside the three collections, still indexed by `#themes`

## Quick start

```bash
npm install
npm run dev       # http://localhost:4321/orita/ (drafts visible, no search index)
npm run build     # Astro + RSS + PNG share cards + Pagefind search -> dist/
npm run preview   # serve dist/ locally
```

Site settings (URL, base path, links, collections and Giscus comments) live in `src/config.ts`.

## Documentation

- [Writing & publishing](docs/writing.md) — creating posts, drafts, scheduling, media, embeds, math and sharing
- [Backing up & exporting](docs/backup-and-export.md) — full-repo backups, one-click GitHub Actions export, selective ZIP slices and moving hosts
- [Setup & archive imports](docs/setup-and-imports.md) — GitHub Pages, custom domains, Giscus comments and archive importers
