import { create } from "zustand";
import type { MediaItem } from "@/api/types";

// Pass the visible order to the fullscreen route without putting hundreds of IDs in its URL.
export const useGallery = create<{ items: MediaItem[]; start?: number; current?: number }>(() => ({
  items: [],
}));
