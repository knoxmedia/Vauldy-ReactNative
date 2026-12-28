import type { MediaItem } from "@/api/types";

export type PhotoDim = { w: number; h: number };

export const PHOTO_QUERY_LIMIT = 5000;
export const PHOTO_MASONRY_GAP = 8;
export const PHOTO_MASONRY_MIN_COL_PX = 154;
export const PHOTO_MASONRY_MAX_COLS = 5;

export function photoMasonryColumnCount(containerWidth: number): number {
  if (containerWidth <= 0) return 2;
  const raw = Math.floor(
    (containerWidth + PHOTO_MASONRY_GAP) / (PHOTO_MASONRY_MIN_COL_PX + PHOTO_MASONRY_GAP),
  );
  return Math.max(2, Math.min(PHOTO_MASONRY_MAX_COLS, raw));
}

export function photoMasonryColumnWidth(containerWidth: number, cols: number): number {
  return (containerWidth - (cols - 1) * PHOTO_MASONRY_GAP) / cols;
}

export function resolvePhotoDim(item: MediaItem, dims: ReadonlyMap<number, PhotoDim>): PhotoDim {
  const loaded = dims.get(item.id);
  if (loaded && loaded.w > 0 && loaded.h > 0) return loaded;
  if (item.width > 0 && item.height > 0) return { w: item.width, h: item.height };
  return { w: 3, h: 4 };
}

export function estimatePhotoCardHeight(
  item: MediaItem,
  colWidth: number,
  dims: ReadonlyMap<number, PhotoDim>,
): number {
  const { w, h } = resolvePhotoDim(item, dims);
  return (colWidth * h) / w;
}

type PlacedPhoto = { item: MediaItem; left: number; top: number; height: number };
type MonthHeading = { month: string; count: number; top: number; height: number };

// Keep scroll offsets for the entire album without mounting every thumbnail.
// Each new month starts beneath the tallest column of the previous month.
export function layoutPhotos(
  groups: ReturnType<typeof groupPhotos>,
  cols: number,
  width: number,
  dims: ReadonlyMap<number, PhotoDim>,
  headingHeight: number,
) {
  const photos: PlacedPhoto[] = [];
  const headings: MonthHeading[] = [];
  let top = 0;
  for (const [month, items] of groups) {
    headings.push({ month, count: items.length, top, height: headingHeight });
    const heights = Array<number>(cols).fill(top + headingHeight);
    for (const item of items) {
      const column = heights.indexOf(Math.min(...heights));
      const height = estimatePhotoCardHeight(item, width, dims);
      photos.push({ item, top: heights[column], left: column * (width + PHOTO_MASONRY_GAP), height });
      heights[column] += height + PHOTO_MASONRY_GAP;
    }
    top = Math.max(...heights);
  }
  return { photos, headings, height: top };
}

export function visiblePhotos<T extends { top: number; height: number }>(
  items: T[],
  band: number,
  screen: number,
) {
  // Buffer two screens before and after the viewport for fast flicks.
  const start = (band - 2) * screen,
    end = (band + 4) * screen;
  return items.filter((row) => row.top < end && row.top + row.height > start);
}

export function groupPhotos(items: MediaItem[]) {
  const groups = new Map<string, MediaItem[]>();
  for (const item of items) {
    const month = item.photo_taken_at?.match(/^(\d{4})-(0[1-9]|1[0-2])/);
    const key = month?.[0] ?? "";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  return [...groups].sort(([a], [b]) => b.localeCompare(a));
}
