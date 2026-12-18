import { describe, expect, it } from "vitest";
import { searchYouTubeVideoId } from "../../src/server/youtube";

const respond = (body: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("searchYouTubeVideoId", () => {
  it("첫 영상 ID를 돌려준다", async () => {
    const id = await searchYouTubeVideoId("밤산책 - 새벽 노래", "key", respond({ items: [{ id: { videoId: "v1" } }] }));
    expect(id).toBe("v1");
  });
  it("키가 없거나, 결과가 없거나, 실패하면 null", async () => {
    expect(await searchYouTubeVideoId("x", undefined, respond({}))).toBeNull();
    expect(await searchYouTubeVideoId("x", "key", respond({ items: [] }))).toBeNull();
    expect(await searchYouTubeVideoId("x", "key", respond({}, 403))).toBeNull();
    expect(await searchYouTubeVideoId("", "key", respond({ items: [{ id: { videoId: "v" } }] }))).toBeNull();
  });
});
