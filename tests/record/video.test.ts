import { describe, expect, it } from "vitest";
import { extractYouTubeId, sanitizeVideos, stripUrls } from "../../src/features/record/video";

const ID = "W6KtUOmPfN8";

describe("extractYouTubeId", () => {
  it("유튜브 주소 모양마다 아이디를 찾는다", () => {
    const forms = [
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=AbCdEf123`,
      `youtu.be/${ID}`,
      `https://www.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/watch?feature=share&v=${ID}&t=42s`,
      `https://youtube.com/watch?v=${ID}&list=PL123`,
      `https://m.youtube.com/watch?v=${ID}`,
      `http://music.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://youtube.com/shorts/${ID}?feature=share`,
      `https://www.youtube.com/live/${ID}?si=x`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube-nocookie.com/embed/${ID}?start=10`,
      `www.youtube.com/watch?v=${ID}`,
    ];
    forms.forEach((f) => expect(extractYouTubeId(f), f).toBe(ID));
  });

  it("글 안에 섞인 주소도 찾는다", () => {
    expect(extractYouTubeId(`이거 진짜 웃김 https://youtu.be/${ID}?si=abc ㅋㅋ`)).toBe(ID);
    expect(extractYouTubeId(`(https://www.youtube.com/watch?v=${ID})`)).toBe(ID);
    expect(extractYouTubeId(`첫째 https://example.com/a 둘째 https://youtu.be/${ID}.`)).toBe(ID);
  });

  it("유튜브가 아니거나 아이디가 틀리면 null", () => {
    expect(extractYouTubeId("고양이 영상")).toBeNull();
    expect(extractYouTubeId("https://vimeo.com/123456")).toBeNull();
    expect(extractYouTubeId("https://example.com/watch?v=W6KtUOmPfN8")).toBeNull();
    expect(extractYouTubeId("https://notyoutube.com/watch?v=W6KtUOmPfN8")).toBeNull();
    expect(extractYouTubeId("https://www.youtube.com/watch?v=short")).toBeNull();
    expect(extractYouTubeId("https://youtu.be/abc")).toBeNull();
    expect(extractYouTubeId("https://www.youtube.com/@himustard")).toBeNull();
    expect(extractYouTubeId("https://www.youtube.com/channel/UCabcdefghijk")).toBeNull();
    expect(extractYouTubeId("")).toBeNull();
    expect(extractYouTubeId(undefined)).toBeNull();
  });
});

describe("stripUrls", () => {
  it("주소를 지우고 공백을 줄인다", () => {
    expect(stripUrls(`고양이 영상 https://youtu.be/${ID}?si=a 진짜 웃김`)).toBe("고양이 영상 진짜 웃김");
    expect(stripUrls(`https://youtu.be/${ID}`)).toBe("");
    expect(stripUrls(`youtu.be/${ID} 이거`)).toBe("이거");
    expect(stripUrls("이거 https://vimeo.com/1 최고")).toBe("이거 최고");
  });
  it("주소가 없으면 그대로(공백도 건드리지 않는다)", () => {
    expect(stripUrls("고양이  영상")).toBe("고양이  영상");
  });
});

describe("sanitizeVideos", () => {
  it("answer12·13만, 아이디와 제목이 있는 것만 남긴다", () => {
    const ok = { id: ID, title: " 제목 ", channel: "채널" };
    expect(
      sanitizeVideos({
        answer12: ok,
        answer13: { id: "x", title: "틀린 아이디" },
        answer1: ok,
      })
    ).toEqual({ answer12: { id: ID, title: "제목", channel: "채널" } });
    expect(sanitizeVideos({ answer12: { id: ID, title: "" } })).toBeNull();
    expect(sanitizeVideos(null)).toBeNull();
    expect(sanitizeVideos([ok])).toBeNull();
  });
  it("설명은 주소를 빼고 400자로 자른다", () => {
    const r = sanitizeVideos({ answer13: { id: ID, title: "t", channel: 3, description: "가".repeat(500) + " https://a.b" } });
    expect(r && r.answer13.channel).toBe("");
    expect(Array.from((r && r.answer13.description) || "").length).toBe(400);
  });
});
