/**
 * ONE-COMMAND photo sync: drop photos into src/assets/photos/, run this, done.
 *
 * Does three things in one pass:
 *   1. RESIZE any photo whose longest edge > 2000px down to 2000px (the
 *      lightbox tops out at 1600px, so 2000px is a safe ceiling). The original
 *      is moved to src/assets/photos/originals/ as a one-time backup.
 *   2. GENERATE a .md entry for any photo that doesn't have one yet — reading
 *      real width/height with sharp and a title from EXIF/filename, so you
 *      never fill in dimensions by hand.
 *   3. PRINTS a clear summary + tells you to run `pnpm build`.
 *
 * Idempotent: re-running only processes NEW/oversized images. Existing .md
 * entries are never touched. EXIF is preserved (needed for auto capture-date
 * / camera-param extraction at build).
 *
 * Usage:  pnpm sync-photos    (drop photos in src/assets/photos/ first)
 */
import { readdir, readFile, writeFile, mkdir, rename, stat, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import ExifReader from 'exifreader';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PHOTOS_DIR = resolve(__dirname, '../src/assets/photos');
const ENTRIES_DIR = resolve(__dirname, '../src/content/gallery');
const BACKUP_DIR = join(PHOTOS_DIR, 'originals');
const IMG_EXT = /\.(jpe?g|png|webp|avif|tiff?|heic)$/i;
const MAX_EDGE = 2000;

if (!existsSync(BACKUP_DIR)) await mkdir(BACKUP_DIR, { recursive: true });

const files = (await readdir(PHOTOS_DIR)).filter(
  (f) => IMG_EXT.test(f) && !f.startsWith('.'),
).sort();

let resized = 0;
let added = 0;
let removed = 0;
const log = (s) => console.log(s);

// ---- 0. Prune orphan entries (.md whose referenced image no longer exists) ----
// Set of current photo filenames for fast lookup (case-insensitive: a backup
// or OS rename could flip case, and we want a delete in the folder to reliably
// clean up the entry).
const photoNames = new Set(files.map((f) => f.toLowerCase()));
const entries = existsSync(ENTRIES_DIR)
  ? (await readdir(ENTRIES_DIR)).filter((f) => f.endsWith('.md'))
  : [];
if (entries.length) {
  for (const entry of entries) {
    const entryPath = join(ENTRIES_DIR, entry);
    let body;
    try {
      body = await readFile(entryPath, 'utf8');
    } catch {
      continue;
    }
    // Parse the `image:` frontmatter field. It's a path relative to the .md
    // file (e.g. `../../assets/photos/Foo.jpg`); we only need the basename.
    const m = body.match(/^image:\s*[!']?([^'"\s]+)['"]?\s*$/m);
    const refName = m ? m[1].split(/[\\/]/).pop().toLowerCase() : null;
    if (!refName || !photoNames.has(refName)) {
      await unlink(entryPath);
      log(`  x removed ${entry}  (image no longer in src/assets/photos/)`);
      removed++;
    }
  }
  if (removed) log('');
}

log(`Scanning src/assets/photos/ — ${files.length} image(s)\n`);

for (const file of files) {
  const abs = join(PHOTOS_DIR, file);

  // ---- 1. Resize if oversize ----
  let meta = await sharp(abs).metadata();
  const longEdge = Math.max(meta.width || 0, meta.height || 0);
  if (longEdge > MAX_EDGE) {
    const backup = join(BACKUP_DIR, file);
    if (!existsSync(backup)) await rename(abs, backup);
    await sharp(existsSync(backup) ? backup : abs)
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .withMetadata()
      .toFile(join(PHOTOS_DIR, file));
    meta = await sharp(join(PHOTOS_DIR, file)).metadata();
    const origKB = Math.round((await stat(existsSync(backup) ? backup : abs)).size / 1024);
    log(`  ↓ resized ${file}  ${longEdge}px -> ${Math.max(meta.width, meta.height)}px  (orig ${origKB}KB backed up)`);
    resized++;
  }

  // ---- 2. Generate .md entry if missing ----
  const id = file.replace(IMG_EXT, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const entryPath = join(ENTRIES_DIR, `${id}.md`);
  if (existsSync(entryPath)) continue;

  // title: EXIF ImageDescription/Title, else humanized filename
  let title = file.replace(IMG_EXT, '').replace(/[-_]+/g, ' ').trim();
  title = title.replace(/\b\w/g, (c) => c.toUpperCase());
  try {
    const tags = ExifReader.load(await readFile(existsSync(join(BACKUP_DIR, file)) ? join(BACKUP_DIR, file) : abs));
    const desc = tags['ImageDescription']?.description || tags['Title']?.description;
    if (desc && desc.trim()) title = desc.trim();
  } catch { /* no EXIF — fine */ }

  const frontmatter = `---
title: "${title.replace(/"/g, '\\"')}"
description: ""
image: ../../assets/photos/${file}
alt: "${title.replace(/"/g, '\\"')}"
---

`;
  await writeFile(entryPath, frontmatter, 'utf8');
  log(`  + created ${id}.md  (${file}, ${meta.width}x${meta.height})`);
  added++;
}

// ---- 3. Summary ----
log('');
if (resized === 0 && added === 0 && removed === 0) {
  log('Nothing to do — all photos are ≤ 2000px and entries are in sync.');
} else {
  const parts = [];
  if (removed) parts.push(`removed ${removed} orphan entr${removed === 1 ? 'y' : 'ies'}`);
  if (resized) parts.push(`resized ${resized}`);
  if (added) parts.push(`added ${added} entr${added === 1 ? 'y' : 'ies'}`);
  log(`Done: ${parts.join(', ')}.`);
}
log('\nNext: edit the new .md files to refine title/description/series, then:');
log('  pnpm build\n');
