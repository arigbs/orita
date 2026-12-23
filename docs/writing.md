# Writing & publishing

## Creating a post

Create a Markdown file at `src/content/posts/my-post.md` (or `.mdx` to use Astro components). The file name becomes the URL: `/orita/posts/my-post/`.

```yaml
---
title: "Lagos 2060: a walk through the lagoon city"
date: 2026-12-20               # future date = scheduled (published by the daily rebuild)
updated: 2026-12-22            # optional
summary: "One-line standfirst shown under the title and in feeds."
collections: ["DesignPages"]   # any of: DesignPages, te-ki-ina-lo-gist, What if! — omit for an uncollected musing
themes: ["LAGOS_2060", "urbanism"]
draft: true                    # optional; drafts never reach the built site, RSS, search or share cards
comments: false                # optional; turn Giscus off for this post
heroImage: "/media/posts/my-post/hero.jpg"   # optional
heroCaption: "Caption for the hero image"    # optional
---
```

- **Uncollected musings:** omit `collections` (or use `[]`). They appear in the main stream with date and `#themes`, without a collection label.
- **Drafts:** set `draft: true`. Drafts are visible in `npm run dev` only and excluded from builds, RSS feeds, search and share cards.
- **Scheduled posts:** set a future `date`. GitHub Actions rebuilds the site every day at **06:00 UTC (07:00 CET)** and publishes any post whose date has passed.

## Media, code, math & embeds

Put media files in `public/media/posts/<slug>/` and reference them from the site root — the base path is added automatically:

```md
![Alt text](/media/posts/my-post/photo.jpg)

<figure><img src="/media/posts/my-post/plan.png" alt="Plan"><figcaption>Ground floor plan.</figcaption></figure>

<video src="/media/posts/my-post/walkthrough.mp4" controls></video>
<audio src="/media/posts/my-post/note.mp3" controls></audio>
```

Images open in a click-to-zoom lightbox. In `.mdx` posts you can also use components (see the draft `src/content/posts/feature-tour.mdx` for examples):

```mdx
import YouTube from '../../components/YouTube.astro';
import Figure from '../../components/Figure.astro';
import Gallery from '../../components/Gallery.astro';

<YouTube id="VIDEO_ID" />            {/* privacy-enhanced youtube-nocookie.com */}
<Gallery cols={3}><Figure src="/media/posts/x/a.jpg" alt="…" caption="…" /> …</Gallery>
```

- **Code blocks:** Shiki syntax highlighting with a Copy button.
- **Math:** KaTeX — inline `$E = mc^2$`, display `$$ … $$`. Use `\$` for a literal dollar sign.

## Sharing (zero credentials)

Every post gets plain share links (X, LinkedIn, Facebook), Copy link, the native browser Share button where supported, **Print / Save PDF** (for downloading the full piece in a clean broadsheet print layout), full Open Graph / Twitter Card tags, and two build-time PNG cards:

- `/cards/og/<slug>.png` (1200×630)
- `/cards/instagram/<slug>.png` (1080×1350, linked as “Social card (PNG)”, stamped with the post's exact URL)

Both cards automatically include an image when the post has one, using this priority: `cardImage` (“Card image” in Pages CMS) → `heroImage` → the first local image in the post body → clean typographic layout for text-only posts.

No API keys, OAuth apps or tracking scripts are required.

## Inline image captions & sizing (Pages CMS & Markdown)

Inside any post body, standalone images automatically upgrade to styled `<figure>` blocks:

- **Caption:** add an image title (`![alt](/media/posts/slug/pic.jpg "Your caption")`) **or** put an *italic* line immediately underneath the image in the Pages CMS editor.
- **Size:** add `#small` (50% width), `#medium` (75% width), or `#wide` (breaks out wider than the text column) to the image's alt text, title, or URL fragment — for example `![Lubi board #wide](/media/posts/slug/pic.jpg)` or `![alt](/media/posts/slug/pic.jpg#small)`.
