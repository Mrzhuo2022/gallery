import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * `gallery` content collection.
 *
 * The `image` field uses Astro's `image()` helper which validates that the
 * referenced file exists and turns it into an optimisable ImageMetadata —
 * that metadata ALREADY carries the image's real `width`/`height`, so every
 * layout (bento masonry, lightbox, srcset) reads dimensions from `image`
 * itself. The optional `width`/`height` frontmatter fields below exist only
 * as a manual override / legacy convenience; they are NOT required and are
 * NOT read for layout. Leave them out — just drop the photo in and fill in
 * the descriptive fields.
 *
 * `date`/`location` are OPTIONAL manual overrides; by default capture date +
 * camera params are AUTO-extracted from the image's EXIF at build time
 * (see src/lib/exif.ts).
 *
 * Path in frontmatter is relative to the entry file itself, e.g. an entry at
 * `src/content/gallery/photo-1.md` references `../../assets/photos/photo-1.jpg`.
 */
const gallery = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/gallery' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      image: image(),
      /** Optional; auto-read from the image itself when omitted. */
      width: z.number().int().positive().optional(),
      height: z.number().int().positive().optional(),
      alt: z.string().optional(),
      date: z.string().optional(),
      location: z.string().optional(),
      /** Optional series / album name. Drives the series badge + grouping hints. */
      series: z.string().optional(),
    }),
});

export const collections = { gallery };

