/**
 * Pre-compresses source photos so the build (and the browser) don't have to
 * decode 6000px / 6MB originals. Any image in src/assets/photos/ whose LONGEST
 * edge exceeds --max is resized down to --max on the long edge (aspect ratio
 * kept). The original is moved to src/assets/photos/originals/ as a one-time
 * backup; re-running is a no-op for already-small files.
 *
 * Why 2000px: the lightbox tops out at 1600px wide, the masonry columns are
 * ~320px each — nothing ever displays larger than ~1600px, so 2000px is a safe
 * ceiling with a little headroom. EXIF is preserved (needed for the auto
 * capture-date / camera-param extraction).
 *
 * Usage: pnpm resize-photos   (optional: --max 2400)
 */
import { readdir, mkdir, rename, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PHOTOS_DIR = resolve(__dirname, "../src/assets/photos");
const BACKUP_DIR = join(PHOTOS_DIR, "originals");
const IMG_EXT = /\.(jpe?g|png|webp|tiff?)$/i;

// Parse --max from argv.
const maxArg = process.argv.slice(2).find((a) => a.startsWith("--max"));
const MAX = maxArg
  ? Number(
      maxArg.split("=")[1] ?? process.argv[process.argv.indexOf(maxArg) + 1],
    )
  : 2000;

if (!existsSync(BACKUP_DIR)) await mkdir(BACKUP_DIR, { recursive: true });

const files = (await readdir(PHOTOS_DIR)).filter(
  (f) => IMG_EXT.test(f) && !f.startsWith("."),
);

let resized = 0;
let skipped = 0;

for (const file of files) {
  const abs = join(PHOTOS_DIR, file);
  const meta = await sharp(abs).metadata();
  const long = Math.max(meta.width || 0, meta.height || 0);

  if (long <= MAX) {
    skipped++;
    continue;
  }

  // Back up the original once (don't overwrite an existing backup).
  const backup = join(BACKUP_DIR, file);
  if (!existsSync(backup)) {
    await rename(abs, backup); // move original to backup
  }
  // Resize from the backup (or the already-backed-up original) into place.
  await sharp(existsSync(backup) ? backup : abs)
    .resize({
      width: MAX,
      height: MAX,
      fit: "inside",
      withoutEnlargement: true,
    })
    .withMetadata() // keep EXIF
    .toFile(join(PHOTOS_DIR, file));

  const after = await sharp(join(PHOTOS_DIR, file)).metadata();
  const beforeKB = Math.round((await stat(backup)).size / 1024);
  console.log(
    `  ↓ ${file}  ${meta.width}x${meta.height} -> ${after.width}x${after.height}  (${beforeKB}KB orig backed up)`,
  );
  resized++;
}

console.log(
  resized === 0
    ? `\nNothing to do. ${skipped} image(s) already ≤ ${MAX}px on the long edge.`
    : `\nResized ${resized} image(s) to ≤ ${MAX}px. Originals backed up in src/assets/photos/originals/. Re-run \`pnpm build\`.`,
);
