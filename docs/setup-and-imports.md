# Setup & archive imports

## GitHub Pages & daily scheduled builds

1. In GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Pushing to `main` runs **Deploy Oríta to GitHub Pages** automatically. It also runs daily at **06:00 UTC (07:00 CET)** so scheduled posts go live without manual intervention.
3. To verify a build locally before pushing, run `npm run build && npm run verify:dist`.

## Custom domain

Set `SITE.url` to your domain and `SITE.base` to `''` in `src/config.ts`, then configure the custom domain in **Settings → Pages**. All post URLs, media paths, RSS feeds and share cards read from `src/config.ts`.

## Comments (Giscus)

Comments are wired in `src/config.ts` and stay hidden until enabled:

1. Enable **Settings → General → Features → Discussions**.
2. Install the [giscus app](https://github.com/apps/giscus) on `arigbs/orita`.
3. Open https://giscus.app, enter `arigbs/orita` and category **General**, then copy `data-repo-id` and `data-category-id` into `GISCUS.repoId` and `GISCUS.categoryId` in `src/config.ts`.

## Archive importers & verifiers

The legacy Blogger and Guardian Life archives were imported using deterministic, rule-based converters (no AI rewriting or paraphrasing):

```bash
npm run import:blogger   # fetch Blogger feeds, convert to Markdown, download images to public/media/posts/<slug>/
npm run verify:blogger   # compare every imported post with the live Blogger feed; exits 1 on any discrepancy
```

- **Blogger sources:** `designpages.blogspot.com` → DesignPages, `te-ki-ina-lo-gist.blogspot.com` → te-ki-ina-lo-gist.
- **Guardian Life:** `scripts/import-guardianlife.mjs` and `scripts/verify-guardianlife-import.mjs` handle the 4 archived Guardian Life articles imported into DesignPages.
- **Safety:** re-running the Blogger importer replaces only files marked `importedFrom: blogger`; hand-written posts are never touched.

## Project layout

```text
src/config.ts               site, links, collections, Giscus
src/content/posts/          Markdown / MDX posts
src/pages/                  home, posts, collections, themes, about, search, RSS, PNG cards
src/lib/cards.ts            satori + resvg Editorial Broadsheet share cards
scripts/                    archive importers, verifiers and backup export
public/media/posts/<slug>/  post images and media
docs/                       writing, backup/export and setup guides
```
