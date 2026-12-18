import { KV, PHOTO_ITEMS_KEY } from "../record/storage";
import type { Photos } from "../record/types";
import { MAX_MORE, PhotoItem, StoredPhoto } from "./uploadQueue";

function isStoredPhoto(v: any): v is StoredPhoto {
  return v && typeof v.id === "string" && (v.slot === "main" || v.slot === "more") && typeof v.url === "string";
}

export function loadStoredPhotos(storage: KV): StoredPhoto[] {
  try {
    const raw = storage.getItem(PHOTO_ITEMS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isStoredPhoto) : [];
  } catch {
    return [];
  }
}

export function saveStoredPhotos(storage: KV, items: PhotoItem[]): void {
  const done: StoredPhoto[] = items
    .filter((i) => i.status === "done" && i.url)
    .map((i) => ({ id: i.id, slot: i.slot, url: i.url as string }));
  storage.setItem(PHOTO_ITEMS_KEY, JSON.stringify(done));
}

export function toPhotos(stored: StoredPhoto[]): Photos | null {
  const main = stored.find((p) => p.slot === "main");
  if (!main) return null;
  return {
    main: main.url,
    more: stored.filter((p) => p.slot === "more").map((p) => p.url).slice(0, MAX_MORE),
  };
}
