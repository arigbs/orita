# Oríta

*Oríta* is Yoruba for **crossroads — a meeting point**. This repository is Ayodele Arigbabu's portable static publishing platform: three curated collections (**DesignPages**, **te-ki-ina-lo-gist**, **What if!**), uncollected musings, and cross-cutting **#themes**, built with [Astro](https://astro.build) into plain HTML.

Live at **https://arigbs.github.io/orita/** once GitHub Pages is enabled (see below).

## Quick start

```bash
npm install
npm run dev       # http://localhost:4321/orita/  (drafts visible, no search index)
npm run build     # Astro + RSS + PNG share cards + Pagefind search -> dist/
npm run preview   # serve dist/ locally
```

All site settings — URL, base path, title, author, Metapunkt / Dada Universe links, collections and Giscus — live in **`src/config.ts`**. To move to a custom domain, set `SITE.url` to the domain and `SITE.base` to `''`; nothing else changes.

## Writing a post

Create `src/content/posts/my-post.md` (or `.mdx` to use components). The file name becomes the URL: `/orita/posts/my-post/`.

```yaml
---
title: "Lagos 2060: a walk through the lagoon city"
date: 2026-12-20            # future date = scheduled (published by the daily rebuild)
updated: 2026-12-22         # optional
summary: "One-line standfirst shown under the title and in feeds."
collections: ["DesignPages"]   # any of: DesignPages, te-ki-ina-lo-gist, What if!  — omit for an uncollected musing
themes: ["LAGOS_2060", "urbanism"]
draft: true                 # optional; drafts never reach the built site, RSS, search or share cards
comments: false             # optional; turn Giscus off for this post
heroImage: "/media/posts/my-post/hero.jpg"   # optional
heroCaption: "Caption for the hero image"    # optional
---
```

- **Uncollected musings**: leave out `collections` (or use `[]`). They appear in the main stream with date and #themes, without a collection label.
- **Drafts**: `draft: true` — visible in `npm run dev` only.
- **Scheduled posts**: give a future `date`. The site rebuilds every day at 06:00 UTC and the post appears on the first build after that moment.

### Media, code, math, embeds

Put files in `public/media/posts/<slug>/` and reference them from the site root — the base path is added automatically:

```md
![Alt text](/media/posts/my-post/photo.jpg)

<figure><img src="/media/posts/my-post/plan.png" alt="Plan"><figcaption>Ground floor plan.</figcaption></figure>

<video src="/media/posts/my-post/walkthrough.mp4" controls></video>
<audio src="/media/posts/my-post/note.mp3" controls></audio>
```

Images open in a click-to-zoom lightbox. In `.mdx` posts you can also use components — see `src/content/posts/feature-tour.mdx` (a draft):

```mdx
import YouTube from '../../components/YouTube.astro';
import Figure from '../../components/Figure.astro';
import Gallery from '../../components/Gallery.astro';

<YouTube id="VIDEO_ID" />            {/* privacy-enhanced youtube-nocookie.com */}
<Gallery cols={3}><Figure src="/media/posts/x/a.jpg" alt="…" caption="…" /> …</Gallery>
```

- Code fences get Shiki syntax highlighting and a Copy button.
- Math uses KaTeX: inline `$E = mc^2$`, display `$$ … $$`. (Write `\$` for a literal dollar sign.)

### Sharing (zero credentials)

Every post gets plain share links (X, LinkedIn, Facebook), Copy link, the native Share button where the browser supports it, full Open Graph / Twitter Card tags, and two build-time PNG cards: `/cards/og/<slug>.png` (1200×630) and `/cards/instagram/<slug>.png` (1080×1350, linked as “Download card (PNG)”). No API keys, OAuth or tracking scripts.

## Going live on GitHub Pages

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.** Then run the *Deploy Oríta to GitHub Pages* workflow (Actions tab → Run workflow) or push to `main`. It also runs daily at 06:00 UTC.
2. *(Optional, comments)* **Settings → General → Features → Discussions** ✔. Install the [giscus app](https://github.com/apps/giscus) on `arigbs/orita`, open https://giscus.app, enter `arigbs/orita` and category **General**, then copy `data-repo-id` and `data-category-id` into `GISCUS.repoId` / `GISCUS.categoryId` in `src/config.ts`. Comments stay hidden until both are set.

## Blogger archive importer & verifier

The DesignPages and te-ki-ina-lo-gist Blogger archives are imported by a deterministic, rule-based converter — no AI rewriting or paraphrasing.

```bash
npm run import:blogger   # fetch feeds, convert to Markdown, download images to public/media/posts/<slug>/
npm run verify:blogger   # compare every imported post with the live Blogger feed; exits 1 on any discrepancy
```

- Sources: `designpages.blogspot.com` → DesignPages, `te-ki-ina-lo-gist.blogspot.com` → te-ki-ina-lo-gist (paginated beyond 500 posts if needed).
- Kept verbatim: title, publication date, Blogger labels (as #themes), canonical `sourceUrl`.
- The verifier renders each Markdown file with the same remark/rehype pipeline as the site and checks title, date, every word of body text, image count and local image files. Images that Blogger no longer serves are listed and shown on the site as an "image no longer available" note.
- Re-running the importer replaces only files marked `importedFrom: blogger`; hand-written posts are never touched. Reports are written to `scripts/blogger-import-report.json` and `scripts/blogger-verify-report.json`.

## Backing up & exporting

Every post is plain Markdown and every image lives in `public/media/posts/`, so a `git clone` or **Code → Download ZIP** is always a complete backup. To export a **slice** as a self-contained ZIP:

```bash
npm run export                                              # the whole archive (drafts excluded) -> exports/
npm run export -- --collection DesignPages                  # one collection: DesignPages | te-ki-ina-lo-gist | What if! | uncollected
npm run export -- --theme Design                            # one #theme (case-insensitive)
npm run export -- --from 2009 --to 2010                     # a date range (YYYY, YYYY-MM or YYYY-MM-DD, inclusive)
npm run export -- --collection te-ki-ina-lo-gist --from 2020-01 --include-drafts
npm run export -- --out ~/Desktop/orita.zip                 # custom output path
```

Each ZIP contains `posts/` (the exact Markdown/MDX sources), `media/posts/` (the local images and media those posts use), `manifest.json` (export time, filters, counts and per-post metadata) and a short `README.txt`. The script uses only Node built-ins for the ZIP, so it works on Windows, macOS and Linux. `exports/` is git-ignored.

**One click on GitHub:** open **Actions → Export Oríta backup → Run workflow**, choose the collection and any optional theme, date range or drafts, then download the ZIP from the **Artifacts** section of the finished run (kept for 14 days).

## Project layout

```
src/config.ts               site, links, collections, Giscus
src/content/posts/          Markdown / MDX posts
src/pages/                  home, posts, collections, themes, about, search, RSS, PNG cards
src/lib/cards.ts            satori + resvg Editorial Broadsheet share cards
scripts/                    Blogger importer + verifier, backup export
public/media/posts/<slug>/  post images
```
