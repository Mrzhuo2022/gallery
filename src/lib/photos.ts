import { getCollection } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import { statSync } from 'node:fs';
import { readExif, resolveOriginalPath, type PhotoExif } from './exif';

export interface PhotoWithExif {
  entry: CollectionEntry<'gallery'>;
  exif: PhotoExif | null;
  originalPath: string | null;
  date: string | null; // ISO 8601
  dateLabel: string | null; // "Jun 15, 2024"
}

function fileMtime(path: string): string | null {
  try {
    return new Date(statSync(path).mtimeMs).toISOString();
  } catch {
    return null;
  }
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Attach auto-extracted EXIF + a resolved capture date to every gallery entry.
 * Date priority: EXIF DateTimeOriginal > frontmatter `date` > file mtime.
 */
export async function getPhotosWithExif(): Promise<PhotoWithExif[]> {
  const photos = await getCollection('gallery');
  return photos.map((entry) => {
    const originalPath = resolveOriginalPath(entry.id);
    const exif = originalPath ? readExif(originalPath) : null;
    const date =
      exif?.date ??
      (entry.data.date ?? null) ??
      (originalPath ? fileMtime(originalPath) : null);
    return {
      entry,
      exif,
      originalPath,
      date,
      dateLabel: date ? formatDateLabel(date) : null,
    };
  });
}

export interface YearGroup {
  year: string;
  photos: PhotoWithExif[];
}

export interface SeriesGroup {
  series: string;
  photos: PhotoWithExif[];
  cover: PhotoWithExif;
}

/** Group photos by capture year, newest year first, newest photo first within. */
export function groupByYearDesc(photos: PhotoWithExif[]): YearGroup[] {
  const sorted = [...photos].sort((a, b) => {
    const da = a.date ? Date.parse(a.date) : Number.MIN_SAFE_INTEGER;
    const db = b.date ? Date.parse(b.date) : Number.MIN_SAFE_INTEGER;
    return db - da; // desc
  });
  const map = new Map<string, PhotoWithExif[]>();
  for (const p of sorted) {
    const year = p.date ? new Date(p.date).getUTCFullYear().toString() : 'Undated';
    if (!map.has(year)) map.set(year, []);
    map.get(year)!.push(p);
  }
  // Undated items sort to the very end (MIN_SAFE_INTEGER), so the 'Undated'
  // group is inserted last -> appears last, matching its sort position.
  return [...map.entries()].map(([year, ph]) => ({ year, photos: ph }));
}

/**
 * Group photos by their `series` frontmatter field, newest-first within each,
 * with the series order = newest series first (by its most recent photo).
 * Photos without a series are collected under 'Misc'.
 */
export function groupBySeries(photos: PhotoWithExif[]): SeriesGroup[] {
  const sorted = [...photos].sort((a, b) => {
    const da = a.date ? Date.parse(a.date) : Number.MIN_SAFE_INTEGER;
    const db = b.date ? Date.parse(b.date) : Number.MIN_SAFE_INTEGER;
    return db - da; // desc by capture date
  });
  const map = new Map<string, PhotoWithExif[]>();
  for (const p of sorted) {
    const name = p.entry.data.series ?? 'Misc';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(p);
  }
  return [...map.entries()]
    .map(([series, ph]) => ({ series, photos: ph, cover: ph[0] }))
    .sort((a, b) => {
      // order series by newest photo they contain
      const ta = a.photos[0]?.date ? Date.parse(a.photos[0].date) : Number.MIN_SAFE_INTEGER;
      const tb = b.photos[0]?.date ? Date.parse(b.photos[0].date) : Number.MIN_SAFE_INTEGER;
      return tb - ta;
    });
}

/** URL-safe slug for a series name. */
export function seriesSlug(series: string): string {
  return series
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
