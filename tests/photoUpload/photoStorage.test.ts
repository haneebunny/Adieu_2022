import { describe, expect, it } from "vitest";
import { loadStoredPhotos, saveStoredPhotos, toPhotos } from "../../src/features/photoUpload/photoStorage";
import type { PhotoItem } from "../../src/features/photoUpload/uploadQueue";
import type { KV } from "../../src/features/record/storage";

function memory(): KV & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

const item = (id: string, slot: "main" | "more", status: PhotoItem["status"], url: string | null): PhotoItem => ({
  id,
  slot,
  file: null,
  previewUrl: "",
  status,
  url,
  error: null,
  attempts: 1,
});

describe("photoStorage", () => {
  it("완료된 사진만 저장하고 다시 읽는다", () => {
    const s = memory();
    saveStoredPhotos(s, [item("m", "main", "done", "https://u/m"), item("x", "more", "uploading", null)]);
    expect(loadStoredPhotos(s)).toEqual([{ id: "m", slot: "main", url: "https://u/m" }]);
  });
  it("깨진 값은 빈 배열", () => {
    const s = memory();
    s.setItem("photoItems2026", "{broken");
    expect(loadStoredPhotos(s)).toEqual([]);
  });
  it("toPhotos는 대표가 없으면 null, 있으면 main과 more", () => {
    expect(toPhotos([{ id: "a", slot: "more", url: "https://u/a" }])).toBeNull();
    expect(
      toPhotos([
        { id: "a", slot: "more", url: "https://u/a" },
        { id: "m", slot: "main", url: "https://u/m" },
      ])
    ).toEqual({ main: "https://u/m", more: ["https://u/a"] });
  });
});
