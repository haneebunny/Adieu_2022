import { describe, expect, it } from "vitest";
import { buildRadioScript, Segment } from "../../src/features/radio/radioScript";
import { normalizeAnswers } from "../../src/features/record/normalize";
import { sampleRecord, SAMPLE_PAST_RAW } from "../../src/features/radio/sampleRecord";

const ids = (s: Segment[]) => s.map((x) => x.id);
const texts = (s: Segment[]) => s.filter((x) => x.kind === "line").map((x) => (x as { text: string }).text).join("\n");

describe("buildRadioScript", () => {
  it("작년 기록이 없으면 8번 코너가 없고 첫 방송 클로징이 나온다", () => {
    const s = buildRadioScript(sampleRecord(), null, "seed");
    expect(s.some((x) => x.corner === 8)).toBe(false);
    expect(ids(s)).toContain("9-6-first");
    expect(ids(s)).not.toContain("9-6");
    expect(s[s.length - 1].kind).toBe("share");
  });

  it("같은 시드면 같은 대본", () => {
    const a = buildRadioScript(sampleRecord(), null, "sunnyotter1234");
    const b = buildRadioScript(sampleRecord(), null, "sunnyotter1234");
    expect(a).toEqual(b);
  });

  it("한 마디가 비면 빈 답 문장을 쓴다", () => {
    const r = sampleRecord();
    r.answers.answer1 = "";
    const s = buildRadioScript(r, null, "seed");
    expect(ids(s)).toContain("1-empty");
    expect(ids(s)).not.toContain("1-3");
  });

  it("최고의 순간은 항목 수만큼 나온다", () => {
    const r = sampleRecord();
    r.answers.answer3 = ["제주 여행", "이사"];
    const s = buildRadioScript(r, null, "seed");
    const list = s.filter((x) => x.id.startsWith("2-4-"));
    expect(list.map((x) => (x as { text: string }).text)).toEqual(['하나. "제주 여행"', '둘. "이사"']);
  });

  it("안부 코너가 모두 비면 빈 답 문장 하나만", () => {
    const r = sampleRecord();
    for (const k of ["answer4", "answer5", "answer6", "answer7", "answer8"]) r.answers[k] = "";
    r.answers.answer9 = [];
    const s = buildRadioScript(r, null, "seed").filter((x) => x.corner === 3);
    expect(ids(s)).toEqual(["3-empty"]);
  });

  it("가장 많이 들은 노래가 비면 TOP3 첫 곡을 플레이어에 쓴다", () => {
    const r = sampleRecord();
    r.answers.answer10 = "";
    const s = buildRadioScript(r, null, "seed");
    const player = s.find((x) => x.kind === "player") as { title: string; videoId: string | null };
    expect(player.title).toBe("윤슬밴드 - 여름 끝");
    expect(ids(s)).not.toContain("4-2");
  });

  it("노래가 하나도 없으면 플레이어 없이 빈 답 문장", () => {
    const r = sampleRecord();
    r.answers.answer10 = "";
    r.answers.answer11 = [];
    const s = buildRadioScript(r, null, "seed");
    expect(s.some((x) => x.kind === "player")).toBe(false);
    expect(ids(s)).toContain("4-empty");
  });

  it("조사를 못 고르는 답은 조사 없는 변형을 쓴다", () => {
    const r = sampleRecord();
    r.answers.answer15 = "Dune";
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const t = texts(buildRadioScript(r, null, seed));
      expect(t).toContain("Dune");
      expect(t).not.toMatch(/Dune[이가을를은는]/);
    }
  });

  it("작년 기록이 있으면 1년 전 오늘 코너와 비교 문장이 나온다", () => {
    const past = normalizeAnswers(SAMPLE_PAST_RAW);
    const s = buildRadioScript(sampleRecord({ previousPublicId: "old1234" }), past, "seed");
    const i = ids(s);
    expect(i).toContain("8-1");
    expect(i).toContain("8-word-diff");
    expect(i).toContain("8-song-same10");
    expect(i).toContain("8-top3-same");
    expect(i).toContain("8-book-same");
    expect(i).toContain("8-movie-diff");
    expect(i).toContain("8-food-same");
    expect(i).toContain("8-dare-same");
    expect(i).toContain("9-6");
    expect(i).not.toContain("9-6-first");
    expect(texts(s)).toContain("윤슬밴드 - 여름 끝");
  });

  it("비교할 문장이 하나도 없으면 8번 코너를 통째로 뺀다", () => {
    const r = sampleRecord();
    r.answers.answer15 = "";
    r.answers.answer17 = "";
    const s = buildRadioScript(r, normalizeAnswers({}), "seed");
    expect(s.some((x) => x.corner === 8)).toBe(false);
  });
});
