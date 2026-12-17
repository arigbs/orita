# Backing up & exporting

Every post is plain Markdown/MDX in `src/content/posts/` and every image lives in `public/media/posts/`. Your content is never locked into a database or hosting provider.

## Full-repository backup

Either of these gives you the entire site, posts, media, layout and scripts:

- **In the browser:** on the GitHub repo page, click **Code → Download ZIP**.
- **With Git:** `git clone https://github.com/arigbs/orita.git` (or `git pull` to update an existing local copy).

## Selective ZIP export (one click on GitHub)

To download just a slice of the archive without using the command line:

1. Open **Actions → Export Oríta backup** in GitHub.
2. Click **Run workflow**.
3. Choose a **collection** (`all`, `DesignPages`, `te-ki-ina-lo-gist`, `What if!`, or `uncollected`) and any optional **theme**, **from / to** date range, or **include_drafts** toggle.
4. Wait for the run to finish (under a minute), then open it and download the ZIP under **Artifacts** (kept for 14 days).

## Selective ZIP export (locally)

```bash
npm run export                                              # whole archive (drafts excluded) -> exports/
npm run export -- --collection DesignPages                  # DesignPages | te-ki-ina-lo-gist | What if! | uncollected
npm run export -- --theme Design                            # one #theme (case-insensitive)
npm run export -- --from 2009 --to 2010                     # date range (YYYY, YYYY-MM or YYYY-MM-DD, inclusive)
npm run export -- --collection te-ki-ina-lo-gist --from 2020-01 --include-drafts
npm run export -- --out ~/Desktop/orita.zip                 # custom output path
```

The script uses only Node built-ins for ZIP creation, so it runs on Windows, macOS and Linux with no extra tools. `exports/` is git-ignored.

## What is inside each exported ZIP

- `posts/` — exact Markdown/MDX source files for the matched posts
- `media/posts/` — only the local images and media referenced by those posts
- `manifest.json` — export timestamp, filters used, counts and per-post metadata
- `README.txt` — short summary of the export

## Restoring or moving to another host

- **Restore from a ZIP:** copy `posts/*` into `src/content/posts/` and `media/posts/*` into `public/media/posts/`, then run `npm run build`.
- **Move to a custom domain or another static host (Cloudflare Pages, Netlify, Vercel, self-hosted):** update `SITE.url` and `SITE.base` (set `base` to `''` for a root domain) in `src/config.ts`, run `npm run build`, and serve the generated `dist/` folder.
