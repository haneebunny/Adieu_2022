import { describe, expect, it } from "vitest";
import {
  afterQuestion, beforeQuestion, chapterStatus, isAnswered, loadPassed, markPassed, photosComplete, readAnswer, resumeHref, resumeIndex, saveAnswer,
} from "../../src/features/journal/progress";
import { QUESTIONS, questionsOf } from "../../src/features/journal/questions";
import type { KV } from "../../src/features/record/storage";

function memory(init: Record<string, string> = {}): KV & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
    removeItem: (k) => { delete data[k]; },
  };
}
const q = (k: string) => QUESTIONS.find((x) => x.key === k)!;
const passAll = (s: KV, ch: 1 | 2 | 3 | 4 | 5) => questionsOf(ch).forEach((x) => markPassed(s, x.key));

describe("answers", () => {
  it("기본값: 한 줄은 빈 문자열, 목록은 빈 칸 배열", () => {
    const s = memory();
    expect(readAnswer(s, q("answer1"))).toBe("");
    expect(readAnswer(s, q("answer9"))).toEqual(["", "", "", "", ""]);
  });
  it("기존 형식(JSON 배열 문자열)을 읽는다", () => {
    const s = memory({ answer3: '["제주","",""]' });
    expect(readAnswer(s, q("answer3"))).toEqual(["제주", "", ""]);
  });
  it("저장 형식은 기존과 같다", () => {
    const s = memory();
    saveAnswer(s, q("answer1"), "버텼다");
    saveAnswer(s, q("answer3"), ["제주"]);
    expect(s.data.answer1).toBe("버텼다");
    expect(s.data.answer3).toBe('["제주","",""]');
  });
  it("isAnswered는 공백만 있으면 false", () => {
    const s = memory({ answer1: "  ", answer3: '["","x",""]' });
    expect(isAnswered(s, q("answer1"))).toBe(false);
    expect(isAnswered(s, q("answer3"))).toBe(true);
  });
});

describe("passed / chapter", () => {
  it("markPassed는 중복 없이, 깨진 값은 빈 배열", () => {
    const s = memory({ journalPassed2026: "{bad" });
    expect(loadPassed(s)).toEqual([]);
    markPassed(s, "answer1");
    markPassed(s, "answer1");
    expect(loadPassed(s)).toEqual(["answer1"]);
  });
  it("chapterStatus와 resumeIndex", () => {
    const s = memory({ answer1: "버텼다" });
    markPassed(s, "answer1");
    markPassed(s, "answer2");
    expect(chapterStatus(s, 1)).toEqual({ answered: [true, false, false], passedAll: false });
    expect(resumeIndex(s, 1)).toBe(2);
    markPassed(s, "answer3");
    expect(chapterStatus(s, 1).passedAll).toBe(true);
    expect(resumeIndex(s, 1)).toBe(0);
  });
  it("afterQuestion: 같은 장 다음 질문 → 다음 장 → 사진", () => {
    expect(afterQuestion(1, 0)).toBe("/river/1?q=1");
    expect(afterQuestion(1, 2)).toBe("/river/2");
    expect(afterQuestion(5, 4)).toBe("/river/5?q=5");
    expect(afterQuestion(5, 5)).toBe("/river/6");
  });
});

describe("resumeHref", () => {
  const photoItems = (more: number) =>
    JSON.stringify([{ id: "m", slot: "main", url: "https://u/m" }, ...Array.from({ length: more }, (_, i) => ({ id: "x" + i, slot: "more", url: "https://u/" + i }))]);
  it("처음이면 1장", () => {
    expect(resumeHref(memory())).toBe("/river/1");
  });
  it("1장을 다 지났으면 2장", () => {
    const s = memory();
    passAll(s, 1);
    expect(resumeHref(s)).toBe("/river/2");
  });
  it("모든 장을 지났고 사진이 부족하면 사진, 충분하면 마치며", () => {
    const s = memory({ photoItems2026: photoItems(4) });
    ([1, 2, 3, 4, 5] as const).forEach((c) => passAll(s, c));
    expect(photosComplete(s)).toBe(false);
    expect(resumeHref(s)).toBe("/river/6");
    s.setItem("photoItems2026", photoItems(5));
    expect(resumeHref(s)).toBe("/river/end");
  });
});

describe("beforeQuestion", () => {
  it("장 안에서는 앞 질문", () => {
    expect(beforeQuestion(1, 2)).toBe("/river/1?q=1");
  });
  it("장의 첫 질문에서는 앞 장의 마지막 질문", () => {
    expect(beforeQuestion(2, 0)).toBe(`/river/1?q=${questionsOf(1).length - 1}`);
    expect(beforeQuestion(5, 0)).toBe(`/river/4?q=${questionsOf(4).length - 1}`);
  });
  it("1장 첫 질문에서는 없다", () => {
    expect(beforeQuestion(1, 0)).toBeNull();
  });
});
