import { describe, expect, it } from "vitest";
import { chapterInfo, chapterLabel, CLOSING_CHAPTER, PHOTO_CHAPTER, QUESTIONS, questionsOf } from "../../src/features/journal/questions";

describe("questions", () => {
  it("answer1~24가 순서대로 하나씩", () => {
    expect(QUESTIONS.map((q) => q.key)).toEqual(Array.from({ length: 24 }, (_, i) => `answer${i + 1}`));
  });
  it("장별 질문 키", () => {
    expect(questionsOf(1).map((q) => q.key)).toEqual(["answer1", "answer2", "answer3"]);
    expect(questionsOf(2).map((q) => q.key)).toEqual(["answer4", "answer5", "answer6", "answer7", "answer8", "answer9"]);
    expect(questionsOf(3).map((q) => q.key)).toEqual(["answer10", "answer11", "answer12", "answer13", "answer14"]);
    expect(questionsOf(4).map((q) => q.key)).toEqual(["answer15", "answer16", "answer17", "answer18"]);
    expect(questionsOf(5).map((q) => q.key)).toEqual(["answer19", "answer20", "answer21", "answer22", "answer23", "answer24"]);
  });
  it("목록 질문의 칸 수", () => {
    const count = (k: string) => {
      const q = QUESTIONS.find((x) => x.key === k)!;
      return q.kind.type === "list" ? q.kind.count : 0;
    };
    expect([count("answer3"), count("answer9"), count("answer11")]).toEqual([3, 5, 3]);
  });
  it("반응 문구는 원래 장난스러운 톤 그대로", () => {
    expect(QUESTIONS.find((q) => q.key === "answer19")!.reaction).toBe("사줘");
    expect(QUESTIONS.find((q) => q.key === "answer18")!.reaction).toBe("가치볼래?우하하");
  });
  it("장 정보와 이름", () => {
    expect(chapterInfo(1)).toMatchObject({ title: "올해의 순간", image: "/img/river_0.webp", href: "/river/1" });
    expect(chapterInfo(6)).toBe(PHOTO_CHAPTER);
    expect(chapterInfo(7)).toBe(CLOSING_CHAPTER);
    expect(chapterLabel(chapterInfo(2))).toBe("2장 · 사람");
    expect(chapterLabel(CLOSING_CHAPTER)).toBe("마치며");
  });
});
