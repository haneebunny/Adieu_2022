import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDraftSaver, DRAFT_DELAY } from "../../src/features/journal/draftSaver";
import { chapterStatus, readAnswer, resumeIndex, saveAnswer } from "../../src/features/journal/progress";
import { QUESTIONS } from "../../src/features/journal/questions";
import type { KV } from "../../src/features/record/storage";

function memory(): KV & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
    removeItem: (k) => { delete data[k]; },
  };
}
const q = (k: string) => QUESTIONS.find((x) => x.key === k)!;

describe("draftSaver", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("300ms 동안 입력이 멈추면 마지막 값만 저장", () => {
    const save = vi.fn();
    const d = createDraftSaver<string>(save);
    d.schedule("버");
    vi.advanceTimersByTime(DRAFT_DELAY - 50);
    d.schedule("버텼");
    vi.advanceTimersByTime(DRAFT_DELAY - 1);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenLastCalledWith("버텼");
  });

  it("flush는 기다리지 않고 바로 저장하고, 저장할 게 없으면 아무것도 안 한다", () => {
    const save = vi.fn();
    const d = createDraftSaver<string>(save);
    d.flush();
    expect(save).not.toHaveBeenCalled();
    d.schedule("새로고침 직전");
    d.flush();
    expect(save).toHaveBeenCalledWith("새로고침 직전");
    vi.advanceTimersByTime(DRAFT_DELAY * 2);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("cancel 뒤에는 저장하지 않는다", () => {
    const save = vi.fn();
    const d = createDraftSaver<string>(save);
    d.schedule("x");
    d.cancel();
    vi.advanceTimersByTime(DRAFT_DELAY * 2);
    d.flush();
    expect(save).not.toHaveBeenCalled();
  });

  it("저장 형식은 남기기와 같다(한 줄은 문자열, 목록은 JSON 배열)", () => {
    const s = memory();
    const one = createDraftSaver<string[]>((v) => saveAnswer(s, q("answer1"), v[0]), 0);
    const list = createDraftSaver<string[]>((v) => saveAnswer(s, q("answer3"), v), 0);
    one.schedule(["쓰는 중"]);
    list.schedule(["제주", "", ""]);
    one.flush();
    list.flush();
    expect(s.data.answer1).toBe("쓰는 중");
    expect(s.data.answer3).toBe('["제주","",""]');
    expect(readAnswer(s, q("answer3"))).toEqual(["제주", "", ""]);
  });

  it("남기기 없이 적어 둔 답도 목차 점은 ●, 이어 하기 위치는 그대로", () => {
    const s = memory();
    saveAnswer(s, q("answer1"), "적기만 함");
    expect(chapterStatus(s, 1).answered[0]).toBe(true);
    expect(chapterStatus(s, 1).passedAll).toBe(false);
    expect(resumeIndex(s, 1)).toBe(0);
  });
});
