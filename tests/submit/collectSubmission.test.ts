import { describe, expect, it } from "vitest";
import { collectSubmission } from "../../src/features/submit/collectSubmission";
import type { KV } from "../../src/features/record/storage";

function memory(initial: Record<string, string>): KV {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

describe("collectSubmission", () => {
  it("localStorage에서 이름·답·사진·작년 ID를 모은다", () => {
    const s = memory({
      name: " 지우 ",
      draftId: "draft-1234-abcd",
      answer1: "버텼다",
      answer3: '["제주"]',
      previousPublicId: "old1234",
      olderPublicId: "older24a",
      photoItems2026: JSON.stringify([
        { id: "m", slot: "main", url: "https://u/m" },
        { id: "a", slot: "more", url: "https://u/a" },
      ]),
    });
    const p = collectSubmission(s, "고등어");
    expect(p.name).toBe("지우");
    expect(p.draftId).toBe("draft-1234-abcd");
    expect(p.answers.answer1).toBe("버텼다");
    expect(p.answers.answer3).toBe('["제주"]');
    expect(p.answers.answer23).toBe("");
    expect(p.photos).toEqual({ main: "https://u/m", more: ["https://u/a"] });
    expect(p.previousPublicId).toBe("old1234");
    expect(p.olderPublicId).toBe("older24a");
    expect(p.secret).toBe("고등어");
  });
  it("작년 ID가 없으면 null, 사진이 없으면 null", () => {
    const p = collectSubmission(memory({ name: "a", draftId: "draft-1234-abcd" }), "abcd");
    expect(p.previousPublicId).toBeNull();
    expect(p.olderPublicId).toBeNull();
    expect(p.photos).toBeNull();
  });
});
