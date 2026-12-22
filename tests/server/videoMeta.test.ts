import { describe, expect, it } from "vitest";
import { fetchVideoMeta, lookupAnswerVideos } from "../../src/server/videoMeta";

const ID = "W6KtUOmPfN8";
const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as unknown as Response;
const OEMBED = { title: "직장인 창환 씨의 하루", author_name: "HiMUSTARD", thumbnail_url: "x" };
const API = { items: [{ id: ID, snippet: { title: "API 제목", channelTitle: "API 채널", description: "설명 https://link.example/a 끝" } }] };

function fakeFetch(routes: { oembed?: () => Promise<Response>; api?: () => Promise<Response> }) {
  const calls: string[] = [];
  const f = (async (url: string) => {
    calls.push(String(url));
    if (String(url).includes("/oembed")) return routes.oembed ? routes.oembed() : json(null, false);
    if (String(url).includes("/youtube/v3/videos")) return routes.api ? routes.api() : json(null, false);
    throw new Error("unexpected " + url);
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("fetchVideoMeta", () => {
  it("키가 없으면 oEmbed만 불러 제목·채널을 쓴다", async () => {
    const { f, calls } = fakeFetch({ oembed: async () => json(OEMBED) });
    expect(await fetchVideoMeta(ID, undefined, f)).toEqual({ id: ID, title: OEMBED.title, channel: "HiMUSTARD" });
    expect(calls.length).toBe(1);
    expect(calls[0]).toContain(encodeURIComponent(`https://www.youtube.com/watch?v=${ID}`));
  });

  it("키가 있으면 설명을 링크 빼고 붙인다", async () => {
    const { f, calls } = fakeFetch({ oembed: async () => json(OEMBED), api: async () => json(API) });
    expect(await fetchVideoMeta(ID, "KEY", f)).toEqual({
      id: ID,
      title: OEMBED.title,
      channel: "HiMUSTARD",
      description: "설명 끝",
    });
    expect(calls.some((c) => c.includes("key=KEY") && c.includes(`id=${ID}`))).toBe(true);
  });

  it("oEmbed가 실패해도 Data API 제목으로", async () => {
    const { f } = fakeFetch({ oembed: async () => json(null, false), api: async () => json(API) });
    const r = await fetchVideoMeta(ID, "KEY", f);
    expect(r && r.title).toBe("API 제목");
    expect(r && r.channel).toBe("API 채널");
  });

  it("실패·예외·틀린 아이디는 null, throw하지 않는다", async () => {
    expect(await fetchVideoMeta(ID, undefined, fakeFetch({}).f)).toBeNull();
    expect(await fetchVideoMeta(ID, "KEY", fakeFetch({ oembed: async () => Promise.reject(new Error("net")) }).f)).toBeNull();
    const throwing = (() => {
      throw new Error("sync");
    }) as unknown as typeof fetch;
    expect(await fetchVideoMeta(ID, undefined, throwing)).toBeNull();
    expect(await fetchVideoMeta("bad", undefined, fakeFetch({ oembed: async () => json(OEMBED) }).f)).toBeNull();
    expect(await fetchVideoMeta(ID, undefined, fakeFetch({ oembed: async () => json({ title: "" }) }).f)).toBeNull();
  });

  it("시간이 넘으면 끊고 null", async () => {
    let aborted = false;
    const slow = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        if (init && init.signal) init.signal.addEventListener("abort", () => (aborted = true));
        setTimeout(() => resolve(json(OEMBED)), 500);
      })) as unknown as typeof fetch;
    const started = Date.now();
    expect(await fetchVideoMeta(ID, undefined, slow, 30)).toBeNull();
    expect(aborted).toBe(true);
    expect(Date.now() - started).toBeLessThan(400);
  });
});

describe("lookupAnswerVideos", () => {
  it("answer12·13의 유튜브 링크만, 같은 영상은 한 번만 부른다", async () => {
    const { f, calls } = fakeFetch({ oembed: async () => json(OEMBED) });
    const r = await lookupAnswerVideos(
      { answer12: `https://youtu.be/${ID}?si=x`, answer13: `이것도 https://www.youtube.com/watch?v=${ID}`, answer1: `https://youtu.be/AAAAAAAAAAA` },
      undefined,
      f
    );
    expect(Object.keys(r)).toEqual(["answer12", "answer13"]);
    expect(r.answer12.title).toBe(OEMBED.title);
    expect(calls.length).toBe(1);
  });

  it("링크가 없거나 못 찾으면 빈 객체", async () => {
    expect(await lookupAnswerVideos({ answer12: "고양이 영상", answer13: "" }, undefined, fakeFetch({}).f)).toEqual({});
    expect(await lookupAnswerVideos({ answer12: `https://youtu.be/${ID}` }, undefined, fakeFetch({}).f)).toEqual({});
  });
});
