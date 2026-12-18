import { describe, expect, it } from "vitest";
import { pickJosa } from "../../src/features/radio/josa";

describe("pickJosa", () => {
  it("받침이 있으면 이/을/은", () => {
    expect(pickJosa("책", "이가")).toBe("이");
    expect(pickJosa("영화관", "을를")).toBe("을");
    expect(pickJosa("떡볶이집", "은는")).toBe("은");
  });
  it("받침이 없으면 가/를/는", () => {
    expect(pickJosa("사과", "이가")).toBe("가");
    expect(pickJosa("노래", "을를")).toBe("를");
    expect(pickJosa("바다", "은는")).toBe("는");
  });
  it("ㄹ 받침도 받침으로 본다", () => {
    expect(pickJosa("달", "이가")).toBe("이");
  });
  it("끝의 따옴표·괄호는 무시한다", () => {
    expect(pickJosa("「작은 숲」", "이가")).toBe("이");
    expect(pickJosa("노래)", "을를")).toBe("를");
  });
  it("한글로 끝나지 않으면 null", () => {
    expect(pickJosa("Dune", "이가")).toBeNull();
    expect(pickJosa("듄 3", "이가")).toBeNull();
    expect(pickJosa("떡볶이🔥", "이가")).toBeNull();
    expect(pickJosa("  ", "이가")).toBeNull();
  });
});
