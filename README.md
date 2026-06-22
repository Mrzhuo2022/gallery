# Gallery

A high-performance photography gallery built with **Astro**, **Tailwind CSS v4**, and Astro's image pipeline.

## Features

- Static Astro output with optimized AVIF/WebP/JPEG images.
- Responsive home photo wall with stitched masonry layout, stable random scaling, no runtime layout JS, and original image aspect ratios preserved.
- Timeline view grouped by capture year.
- Series index and per-series gallery pages.
- In-page lightbox with keyboard navigation, touch swipe gestures, index indicator, loader, fullscreen mode, EXIF panel, and deep-link fallback.
- Build-time EXIF extraction for capture date, camera, lens, aperture, shutter, ISO, and focal length.
- LQIP blur-up for lazy thumbnails and smooth image loading.
- Light/dark theme with smooth transitions and early application to avoid FOUC.
- PWA ready with manifest and theme-color support.
- Sitemap and long-cache deployment headers for Vercel / Netlify.

## Commands

```bash
pnpm install
pnpm dev
pnpm build
pnpm preview
```

Photo utilities:

```bash
pnpm sync           # ONE command: resize + generate entries + build (drop photos first)
pnpm sync-photos    # resize + generate entries only (no build)
pnpm add-photos     # generate missing entries only
pnpm resize-photos  # downsize large source images only
```

## Project structure

```text
.
├── astro.config.mjs
├── netlify.toml
├── vercel.json
├── public/
├── scripts/
│   ├── add-photos.mjs
│   └── resize-photos.mjs
└── src/
    ├── assets/photos/          # source photos used by astro:assets
    ├── components/
    │   ├── BentoGrid.astro     # home stitched masonry wall
    │   ├── Icons.astro
    │   ├── LQIPImage.astro
    │   ├── Lightbox.astro
    │   ├── PhotoThumb.astro
    │   ├── SiteHeader.astro
    │   └── TimelineGallery.astro
    ├── content/gallery/        # photo metadata entries
    ├── layouts/BaseLayout.astro
    ├── lib/
    │   ├── exif.ts
    │   ├── photos.ts
    │   └── preload.ts
    ├── pages/
    │   ├── index.astro
    │   ├── timeline.astro
    │   ├── photo/[slug].astro
    │   └── series/
    └── styles/global.css
```

## Adding photos

1. Drop photos into `src/assets/photos/`.
2. Run **`pnpm sync`** — this one command does everything:
   - downsizes any photo > 2000px on its long edge (originals backed up to
     `src/assets/photos/originals/`),
   - generates a Markdown entry for each new photo (reading real dimensions +
     a title from EXIF/filename — no manual width/height),
   - builds the site.
3. Optionally edit the generated `.md` title/description/series/location, then
   `pnpm build` again.

You can also run the steps separately: `pnpm sync-photos` (resize + entries,
no build), `pnpm resize-photos`, or `pnpm add-photos`.

Example entry:

```md
---
title: "My Shot"
description: "Short caption shown in metadata and previews."
image: ../../assets/photos/my-shot.jpg
alt: "Descriptive alt text"
series: "Landscape"
location: "Tokyo"
---
```

The `image` field is processed by Astro and already includes real width/height metadata, so layout code reads dimensions from the image itself.

## Notes

- Keep photos under `src/assets/photos/`, not `public/`, so Astro can generate responsive `srcset` and modern formats.
- `src/assets/photos/originals/` is used by `pnpm resize-photos` as a backup location. Do not delete it unless you intentionally no longer need original files.
- Avoid adding runtime JavaScript for layout; prefer Astro build-time logic and CSS.
- After adding or changing photos, run `pnpm build` to verify content collection and image generation.
