import type { ReadProgress } from "@/api/types";

export function viewerProgress(msg: Record<string, unknown>): ReadProgress | null {
  if (msg.type === "page") {
    const page = Number(msg.page),
      pages = Number(msg.pages);
    if (!Number.isInteger(page) || !Number.isInteger(pages) || page < 1 || page > pages) return null;
    return { position: "page:" + page, percent: page / pages };
  }
  const percent = Number(msg.percent);
  if (!Number.isFinite(percent) || percent < 0 || percent > 1) return null;
  if (msg.type === "text") return { position: "scroll:" + percent.toFixed(6), percent };
  if (msg.type === "epub" && typeof msg.position === "string" && msg.position.startsWith("epubcfi("))
    return { position: msg.position, percent };
  return null;
}
