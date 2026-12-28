import type { Library, HistoryItem, MediaItem } from "@/api/types";
import { libraryFileType } from "./library";

export function continueVideos(items: HistoryItem[], libraries?: Library[]) {
  const result: MediaItem[] = [];
  const index = new Map(libraries?.map((l) => [l.id, l]));
  for (const row of items) {
    const lib = index.get(row.library_id);
    const type = row.library_type || lib?.type || "";
    const fileType = row.file_type || libraryFileType(type);
    if (
      !row.media_id ||
      row.completed ||
      !Number.isFinite(row.position) ||
      row.position <= 0 ||
      (row.duration > 0 && row.position >= row.duration) ||
      lib?.enabled === 0 ||
      fileType !== "video"
    )
      continue;
    result.push({
      ...row,
      id: row.media_id,
      library_type: type,
      file_type: fileType,
      file_id: "",
      file_path: row.file_path || "",
      width: 0,
      height: 0,
      status: "",
      format: "",
      position: row.position,
    });
  }
  return result;
}
