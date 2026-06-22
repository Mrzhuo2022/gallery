/**
 * Auto-generates gallery entries for any photos in src/assets/photos/ that
 * don't yet have one. Reads width/height + a title hint with sharp, so you
 * NEVER have to fill in dimensions by hand.
 *
 * Usage:
 *   1. Drop your photos into src/assets/photos/   (jpg/jpeg/png/webp/avif)
 *   2. pnpm add-photos
 *   3. pnpm build
 *
 * It is idempotent: re-running only adds entries for NEW images. Existing
 * .md files are never touched. Edit the generated .md to refine title /
 * description / series / location as you like.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import ExifReader from "exifreader";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PHOTOS_DIR = resolve(__dirname, "../src/assets/photos");
const ENTRIES_DIR = resolve(__dirname, "../src/content/gallery");
const IMG_EXT = /\.(jpe?g|png|webp|avif|tiff?|heic)$/i;

/** Turn a filename into a human title: "dolomites-dawn.jpg" -> "Dolomites Dawn". */
function titleFromFilename(name) {
  const base = name.replace(IMG_EXT, "").replace(/[-_]+/g, " ").trim();
  if (!base) return name;
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Best-effort title from EXIF, falling back to the filename. */
async function titleFromImage(absPath, fallback) {
  try {
    const tags = ExifReader.load(await readFile(absPath));
    const desc =
      tags["ImageDescription"]?.description || tags["Title"]?.description;
    if (desc && desc.trim()) return desc.trim();
  } catch {
    /* no EXIF or unreadable — fine */
  }
  return fallback;
}

const idFromName = (name) =>
  name
    .replace(IMG_EXT, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const photos = (await readdir(PHOTOS_DIR))
  .filter((f) => IMG_EXT.test(f))
  .sort();
let added = 0;

for (const file of photos) {
  const absPath = join(PHOTOS_DIR, file);
  const id = idFromName(file);
  const entryPath = join(ENTRIES_DIR, `${id}.md`);

  if (existsSync(entryPath)) continue; // already has an entry — skip

  const meta = await sharp(absPath).metadata();
  const w = meta.width;
  const h = meta.height;
  if (!w || !h) {
    console.warn(`  ! skipping ${file}: could not read dimensions`);
    continue;
  }

  const title = await titleFromImage(absPath, titleFromFilename(file));

  // image path is relative to the .md file (src/content/gallery -> ../../assets/photos)
  const frontmatter = `---
title: "${title.replace(/"/g, '\\"')}"
description: ""
image: ../../assets/photos/${file}
alt: "${title.replace(/"/g, '\\"')}"
---

`;
  await writeFile(entryPath, frontmatter, "utf8");
  console.log(`  + ${id}.md  (${file}, ${w}x${h})`);
  added++;
}

if (added === 0) {
  console.log(
    "No new photos found in src/assets/photos/. Every image already has an entry.",
  );
} else {
  console.log(
    `\nAdded ${added} entr${added === 1 ? "y" : "ies"}. Edit them to refine title/description/series, then run: pnpm build`,
  );
}
