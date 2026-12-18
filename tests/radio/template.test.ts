import { describe, expect, it } from "vitest";
import { fill } from "../../src/features/radio/template";

describe("fill", () => {
  it("값과 조사를 채운다", () => {
    expect(fill("올해의 책은 {b|이가} 됐다", { b: "작은 숲" })).toBe("올해의 책은 작은 숲이 됐다");
    expect(fill("{b|을를} 봤다", { b: "괴물" })).toBe("괴물을 봤다");
  });
  it("조사를 고를 수 없으면 null", () => {
    expect(fill("{b|이가} 됐다", { b: "Dune" })).toBeNull();
  });
  it("비어 있는 값을 참조하면 null", () => {
    expect(fill('"{a}"', { a: "" })).toBeNull();
    expect(fill('"{missing}"', {})).toBeNull();
  });
  it("배열은 나열하거나 인덱스로 꺼낸다", () => {
    expect(fill("{l|나열}.", { l: ["엄마", "민지"] })).toBe("엄마, 민지.");
    expect(fill("{l[1]}", { l: ["엄마", "민지"] })).toBe("민지");
    expect(fill("{l}", { l: ["엄마", "민지"] })).toBe("엄마, 민지");
  });
  it("점이 들어간 키를 지원한다", () => {
    expect(fill('작년엔 "{past.answer1}"', { "past.answer1": "달렸다" })).toBe('작년엔 "달렸다"');
  });
});
