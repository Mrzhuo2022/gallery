import ExifReader from "exifreader";
import { readFileSync } from "node:fs";
import { dirname, resolve, join } from "node:path";

/**
 * Build-time EXIF extraction. Reads the ORIGINAL source photo (which carries
 * its EXIF block) and returns a normalised, display-ready object.
 *
 * EXIF reading is server-side only (build time via exifreader) -> zero bytes
 * shipped to the client.
 */
export interface PhotoExif {
  iso?: number;
  aperture?: string; // "f/2.8"
  shutter?: string; // "1/200s"
  focal?: string; // "50 mm"
  camera?: string; // "Make Model"
  lens?: string;
  rawDate?: string; // raw EXIF "2024:06:15 06:42:11"
  date?: string; // ISO 8601 "2024-06-15T06:42:11.000Z"
}

type Tag = { description?: unknown };
type Tags = Record<string, Tag>;

function desc(tags: Tags, name: string): string | undefined {
  const d = tags[name]?.description;
  if (d == null) return undefined;
  return typeof d === "string" ? d : String(d);
}

function num(tags: Tags, name: string): number | undefined {
  const s = desc(tags, name);
  if (s == null) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

const EXIF_DATE = /^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/;
function parseExifDate(s: string | undefined): string | undefined {
  if (!s) return undefined;
  const m = s.match(EXIF_DATE);
  if (!m) return undefined;
  const [, Y, Mo, D, h, mi, se] = m;
  const iso = `${Y}-${Mo}-${D}T${h}:${mi}:${se}Z`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? undefined : dt.toISOString();
}

export function readExif(absPath: string): PhotoExif | null {
  try {
    const tags = ExifReader.load(readFileSync(absPath)) as unknown as Tags;

    const make = desc(tags, "Make");
    const model = desc(tags, "Model");
    const camera = [make, model].filter(Boolean).join(" ").trim() || undefined;

    const iso =
      num(tags, "ISO") ??
      num(tags, "ISOSpeedRatings") ??
      num(tags, "PhotographicSensitivity");

    const aperture = desc(tags, "FNumber");

    let shutter = desc(tags, "ExposureTime");
    if (shutter && !/s$/i.test(shutter)) shutter = `${shutter}s`;

    const focal = desc(tags, "FocalLength");
    const lens = desc(tags, "LensModel") ?? desc(tags, "LensSpecification");

    const rawDate = desc(tags, "DateTimeOriginal") ?? desc(tags, "DateTime");
    const date = parseExifDate(rawDate);

    if (iso == null && !aperture && !shutter && !focal && !camera && !date) {
      return null;
    }
    return { iso, aperture, shutter, focal, camera, lens, rawDate, date };
  } catch {
    return null;
  }
}

/**
 * Resolve the ORIGINAL source image path for a gallery entry by reading the
 * entry's Markdown frontmatter `image:` field (relative to the .md file) —
 * fully general, works for any image path the user puts in frontmatter.
 */
export function resolveOriginalPath(id: string): string | null {
  const mdPath = join(process.cwd(), "src", "content", "gallery", `${id}.md`);
  let md: string;
  try {
    md = readFileSync(mdPath, "utf8");
  } catch {
    return null;
  }
  const m = md.match(/^image:\s*(.+?)\s*$/m);
  if (!m) return null;
  const rel = m[1].replace(/^['"]|['"]$/g, "");
  return resolve(dirname(mdPath), rel);
}
