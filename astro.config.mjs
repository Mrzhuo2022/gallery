// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// `site` is required so @astrojs/sitemap can emit absolute URLs.
// Change this to your real domain before deploying.
export default defineConfig({
  site: 'https://example.com',
  // Static output by default -> ships pure HTML/CSS, zero framework JS.
  output: 'static',
  build: {
    format: 'directory',
  },
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  image: {
    // sharp is used by astro:assets to generate WebP/AVIF variants.
    // Remote optimization endpoint is left default (local sharp).
  },
});
