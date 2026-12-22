import { describe, expect, it } from "vitest";
import { normalizeAnswers, toRecord } from "../../src/features/record/normalize";

describe("normalizeAnswers", () => {
  it("배열 키는 JSON 문자열도 배열로 바꾸고 빈 칸을 지운다", () => {
    const a = normalizeAnswers({ answer3: '["제주", "", "이사"]', answer9: ["엄마", " "], answer11: "한 곡" });
    expect(a.answer3).toEqual(["제주", "이사"]);
    expect(a.answer9).toEqual(["엄마"]);
    expect(a.answer11).toEqual(["한 곡"]);
  });
  it("텍스트 키는 trim하고 없으면 빈 문자열", () => {
    const a = normalizeAnswers({ answer1: "  버텼다 ", answer2: null });
    expect(a.answer1).toBe("버텼다");
    expect(a.answer2).toBe("");
    expect(a.answer23).toBe("");
  });
});

describe("toRecord", () => {
  it("2026 문서를 기록으로 바꾼다", () => {
    const r = toRecord({
      publicId: "abc1234",
      name: "지우",
      reflectionYear: 2026,
      photos: { main: "https://m", more: ["https://1"] },
      songVideoId: "vid",
      previousPublicId: "old1234",
      olderPublicId: "older24a",
      answer1: "한 마디",
    });
    expect(r.reflectionYear).toBe(2026);
    expect(r.photos).toEqual({ main: "https://m", more: ["https://1"] });
    expect(r.answers.answer1).toBe("한 마디");
    expect(r.previousPublicId).toBe("old1234");
    expect(r.olderPublicId).toBe("older24a");
  });
  it("한글 olderPublicId를 그대로 둔다", () => {
    expect(toRecord({ publicId: "abc1234", olderPublicId: "하니1234" }).olderPublicId).toBe("하니1234");
  });
  it("형식이 이상한 필드는 null", () => {
    const r = toRecord({ publicId: "x", name: "y", photos: "bad" });
    expect(r.reflectionYear).toBeNull();
    expect(r.photos).toBeNull();
    expect(r.songVideoId).toBeNull();
    expect(r.previousPublicId).toBeNull();
    expect(r.olderPublicId).toBeNull();
    expect(r.radioAi).toBeNull();
  });
  it("radioAi는 읽을 때도 검사한다", () => {
    const r = toRecord({
      publicId: "x",
      radioAi: { corners: { "1": " 한마디 ", "11": "버림", "2": 3 }, letter: ["편지", 1], flow: "x", secret: "s" },
    });
    expect(r.radioAi).toEqual({ corners: { "1": ["한마디"] }, notes: {}, letter: ["편지"], flow: [] });
    expect(toRecord({ publicId: "x", radioAi: "문자열" }).radioAi).toBeNull();
    expect(toRecord({ publicId: "x", radioAi: { corners: {}, letter: [], flow: [] } }).radioAi).toBeNull();
  });
  it("videos는 answer12·answer13의 영상 정보만 읽는다", () => {
    const meta = { id: "W6KtUOmPfN8", title: "제목", channel: "채널", description: "설명 https://x.y/z 끝" };
    const r = toRecord({ publicId: "x", videos: { answer12: meta, answer1: meta, answer13: { id: "bad", title: "t" } } });
    expect(r.videos).toEqual({ answer12: { ...meta, description: "설명 끝" } });
    expect(toRecord({ publicId: "x" }).videos).toBeNull();
    expect(toRecord({ publicId: "x", videos: "문자열" }).videos).toBeNull();
  });
});
