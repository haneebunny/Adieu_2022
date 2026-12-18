import { describe, expect, it } from "vitest";
import { getOrCreateDraftId } from "../../src/features/record/draft";
import type { KV } from "../../src/features/record/storage";

function memory(initial: Record<string, string> = {}): KV {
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

describe("getOrCreateDraftId", () => {
  it("없으면 만들고 저장한다", () => {
    const s = memory();
    const id = getOrCreateDraftId(s, () => "draft-0001-abcd");
    expect(id).toBe("draft-0001-abcd");
    expect(s.getItem("draftId")).toBe("draft-0001-abcd");
  });
  it("있으면 그대로 쓴다", () => {
    const s = memory({ draftId: "existing-1234" });
    expect(getOrCreateDraftId(s, () => "new-0000-0000")).toBe("existing-1234");
  });
  it("형식이 이상하면 새로 만든다", () => {
    const s = memory({ draftId: "../x" });
    expect(getOrCreateDraftId(s, () => "fresh-1234-5678")).toBe("fresh-1234-5678");
  });
});
