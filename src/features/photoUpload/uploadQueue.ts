import type { PrepareResult } from "./prepareForUpload";

export const MIN_MORE = 5;
export const MAX_MORE = 10;

export type PhotoSlot = "main" | "more";
export type PhotoStatus = "waiting" | "preparing" | "uploading" | "done" | "failed";

export type PhotoItem = {
  id: string;
  slot: PhotoSlot;
  file: File | null;
  previewUrl: string;
  status: PhotoStatus;
  url: string | null;
  error: "too-large" | "upload" | null;
  attempts: number;
};

export type NewPhoto = { id: string; slot: PhotoSlot; file: File; previewUrl: string };
export type StoredPhoto = { id: string; slot: PhotoSlot; url: string };

export type QueueDeps = {
  prepare(file: File): Promise<PrepareResult>;
  upload(blob: Blob, publicId: string): Promise<string>;
  sleep(ms: number): Promise<void>;
  makePublicId(item: PhotoItem, attempt: number): string;
  onChange(items: PhotoItem[]): void;
  concurrency?: number;
  retryDelays?: number[];
};

export function createUploadQueue(deps: QueueDeps) {
  let items: PhotoItem[] = [];
  let active = 0;
  const concurrency = deps.concurrency || 3;
  const retryDelays = deps.retryDelays || [1000, 3000];

  const emit = () => deps.onChange(items.map((i) => ({ ...i })));
  const get = (id: string) => items.find((i) => i.id === id);
  const update = (id: string, patch: Partial<PhotoItem>) => {
    items = items.map((i) => (i.id === id ? { ...i, ...patch } : i));
    emit();
  };

  async function run(id: string) {
    const item = get(id);
    if (!item || !item.file) return;
    const prepared = await deps.prepare(item.file);
    if (!get(id)) return;
    if (!prepared.ok) {
      update(id, { status: "failed", error: "too-large" });
      return;
    }
    update(id, { status: "uploading" });
    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      const current = get(id);
      if (!current) return;
      try {
        const url = await deps.upload(prepared.blob, deps.makePublicId(current, attempt));
        if (get(id)) update(id, { status: "done", url, error: null, attempts: current.attempts + 1 });
        return;
      } catch {
        if (!get(id)) return;
        update(id, { attempts: current.attempts + 1 });
        if (attempt < retryDelays.length) await deps.sleep(retryDelays[attempt]);
        else update(id, { status: "failed", error: "upload" });
      }
    }
  }

  function pump() {
    while (active < concurrency) {
      const next = items.find((i) => i.status === "waiting");
      if (!next) return;
      active++;
      update(next.id, { status: "preparing" });
      run(next.id).finally(() => {
        active--;
        pump();
      });
    }
  }

  return {
    add(entries: NewPhoto[]) {
      items = items.concat(
        entries.map((e) => ({ ...e, status: "waiting" as PhotoStatus, url: null, error: null, attempts: 0 }))
      );
      emit();
      pump();
    },
    restore(stored: StoredPhoto[]) {
      items = items.concat(
        stored.map((s) => ({
          id: s.id,
          slot: s.slot,
          file: null,
          previewUrl: s.url,
          status: "done" as PhotoStatus,
          url: s.url,
          error: null,
          attempts: 0,
        }))
      );
      emit();
    },
    retry(id: string) {
      const item = get(id);
      if (!item || item.status !== "failed" || !item.file) return;
      update(id, { status: "waiting", error: null });
      pump();
    },
    remove(id: string) {
      items = items.filter((i) => i.id !== id);
      emit();
    },
    getItems: () => items,
  };
}

export function summarize(items: PhotoItem[]) {
  const mainDone = items.some((i) => i.slot === "main" && i.status === "done");
  const moreDone = items.filter((i) => i.slot === "more" && i.status === "done").length;
  const busy = items.some((i) => i.status === "waiting" || i.status === "preparing" || i.status === "uploading");
  return { mainDone, moreDone, busy, canProceed: mainDone && moreDone >= MIN_MORE && moreDone <= MAX_MORE };
}
