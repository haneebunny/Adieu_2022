import { describe, expect, it } from "vitest";
import { MAX_ORIGINAL_BYTES, prepareForUpload } from "../../src/features/photoUpload/prepareForUpload";

const fileOfSize = (bytes: number) => new File([new Uint8Array(bytes)], "p.heic", { type: "image/heic" });

describe("prepareForUpload", () => {
  it("압축에 성공하면 압축본", async () => {
    const small = new Blob(["x"]);
    const r = await prepareForUpload(fileOfSize(100), async () => small);
    expect(r).toEqual({ ok: true, blob: small });
  });
  it("압축에 실패하고 10MB 이하면 원본", async () => {
    const f = fileOfSize(MAX_ORIGINAL_BYTES);
    const r = await prepareForUpload(f, async () => {
      throw new Error("decode");
    });
    expect(r).toEqual({ ok: true, blob: f });
  });
  it("압축에 실패하고 10MB를 넘으면 too-large", async () => {
    const r = await prepareForUpload(fileOfSize(MAX_ORIGINAL_BYTES + 1), async () => {
      throw new Error("decode");
    });
    expect(r).toEqual({ ok: false, reason: "too-large" });
  });
});
