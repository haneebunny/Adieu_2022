import { describe, expect, it } from "vitest";
import { createUploadQueue, PhotoItem, summarize } from "../../src/features/photoUpload/uploadQueue";
import type { PrepareResult } from "../../src/features/photoUpload/prepareForUpload";

type Pending = { publicId: string; resolve(url: string): void; reject(e: Error): void };

const flush = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
};
const photo = (id: string, slot: "main" | "more" = "more") => ({
  id,
  slot,
  file: new File(["x"], `${id}.jpg`),
  previewUrl: `blob:${id}`,
});

function setup(prepare?: (f: File) => Promise<PrepareResult>) {
  let latest: PhotoItem[] = [];
  const pending: Pending[] = [];
  const queue = createUploadQueue({
    prepare: prepare || (async (f) => ({ ok: true, blob: f })),
    upload: (_blob, publicId) => new Promise((resolve, reject) => pending.push({ publicId, resolve, reject })),
    sleep: async () => {},
    makePublicId: (item, attempt) => `${item.id}-${attempt}`,
    onChange: (items) => {
      latest = items;
    },
  });
  return { queue, pending, items: () => latest, byId: (id: string) => latest.find((i) => i.id === id)! };
}

describe("uploadQueue", () => {
  it("동시에 3개까지만 올린다", async () => {
    const { queue, pending } = setup();
    queue.add(["a", "b", "c", "d", "e"].map((id) => photo(id)));
    await flush();
    expect(pending).toHaveLength(3);
    pending[0].resolve("https://u/a");
    await flush();
    expect(pending).toHaveLength(4);
  });

  it("실패하면 자동으로 다시 시도하고 성공하면 done", async () => {
    const { queue, pending, byId } = setup();
    queue.add([photo("a")]);
    await flush();
    pending[0].reject(new Error("net"));
    await flush();
    expect(pending[1].publicId).toBe("a-1");
    pending[1].resolve("https://u/a");
    await flush();
    expect(byId("a")).toMatchObject({ status: "done", url: "https://u/a", attempts: 2 });
  });

  it("세 번 모두 실패하면 failed, retry로 다시 올린다", async () => {
    const { queue, pending, byId } = setup();
    queue.add([photo("a")]);
    for (let i = 0; i < 3; i++) {
      await flush();
      pending[i].reject(new Error("net"));
    }
    await flush();
    expect(byId("a")).toMatchObject({ status: "failed", error: "upload" });
    queue.retry("a");
    await flush();
    expect(pending).toHaveLength(4);
    pending[3].resolve("https://u/a");
    await flush();
    expect(byId("a").status).toBe("done");
  });

  it("too-large면 올리지 않고 failed", async () => {
    const { queue, pending, byId } = setup(async () => ({ ok: false, reason: "too-large" }));
    queue.add([photo("a")]);
    await flush();
    expect(pending).toHaveLength(0);
    expect(byId("a")).toMatchObject({ status: "failed", error: "too-large" });
  });

  it("올리는 중에 빼면 결과를 무시한다", async () => {
    const { queue, pending, items } = setup();
    queue.add([photo("a")]);
    await flush();
    queue.remove("a");
    pending[0].resolve("https://u/a");
    await flush();
    expect(items()).toHaveLength(0);
  });

  it("restore는 완료된 사진을 파일 없이 넣는다", async () => {
    const { queue, items } = setup();
    queue.restore([{ id: "main-1", slot: "main", url: "https://u/m" }]);
    expect(items()[0]).toMatchObject({ id: "main-1", status: "done", url: "https://u/m", file: null, previewUrl: "https://u/m" });
  });
});

describe("summarize", () => {
  const item = (slot: "main" | "more", status: PhotoItem["status"]): PhotoItem => ({
    id: Math.random().toString(36),
    slot,
    file: null,
    previewUrl: "",
    status,
    url: status === "done" ? "https://u" : null,
    error: null,
    attempts: 0,
  });
  it("대표 1장과 추가 5장이 끝나야 진행 가능", () => {
    const four = [item("main", "done"), ...Array.from({ length: 4 }, () => item("more", "done"))];
    expect(summarize(four).canProceed).toBe(false);
    const five = [...four, item("more", "done")];
    expect(summarize(five)).toMatchObject({ mainDone: true, moreDone: 5, canProceed: true, busy: false });
    expect(summarize([...five, item("more", "uploading")]).busy).toBe(true);
    expect(summarize(Array.from({ length: 6 }, () => item("more", "done"))).canProceed).toBe(false);
  });
});
