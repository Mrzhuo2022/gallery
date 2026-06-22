import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro:assets';

/** Shared responsive hints — keep in sync with <LQIPImage> defaults. */
export const SIZES = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw';
export const WIDTHS = [400, 800, 1200];

export interface PreloadEntry {
  href: string;
  srcset: string;
  sizes: string;
  type: string;
}

/**
 * Build a `<link rel=preload imagesrcset>` for an LCP image. Preloads the AVIF
 * variant with `type="image/avif"`: AVIF-capable browsers (93%+) get the
 * smallest bytes ASAP; others skip the preload and the <picture> serves WebP.
 */
export async function buildAvifPreload(src: ImageMetadata): Promise<PreloadEntry> {
  const variants = await Promise.all(
    WIDTHS.map(async (w) => ({
      w,
      url: (await getImage({ src, width: w, format: 'avif', quality: 80 })).src,
    })),
  );
  const srcset = variants.map((v) => `${v.url} ${v.w}w`).join(', ');
  const href = variants.find((v) => v.w === 800)?.url ?? variants[0].url;
  return { href, srcset, sizes: SIZES, type: 'image/avif' };
}
