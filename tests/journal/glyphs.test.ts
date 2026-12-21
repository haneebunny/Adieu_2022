import { describe, expect, it } from "vitest";
import { diffInput, joinsPrevious, splitWords, toGlyphChars } from "../../src/features/journal/ink/glyphs";
import { NB } from "../../src/features/journal/ink/motion";

describe("glyphs", () => {
  it("공백은 NB로, 단어 끝에 붙는다", () => {
    expect(toGlyphChars("a b")).toEqual(["a", NB, "b"]);
    expect(splitWords("한 마디로 말하면?")).toEqual([["한", NB], ["마", "디", "로", NB], ["말", "하", "면", "?"]]);
    expect(splitWords("")).toEqual([]);
  });
  it("입력 비교: 추가", () => {
    expect(diffInput("버텼", "버텼다")).toEqual({ keep: 2, added: ["다"], imeSwap: false });
  });
  it("입력 비교: 한글 조합으로 마지막 글자만 바뀜", () => {
    expect(diffInput("버", "벗")).toEqual({ keep: 0, added: ["벗"], imeSwap: true });
    expect(diffInput("버텨", "버텼")).toEqual({ keep: 1, added: ["텼"], imeSwap: true });
  });
  it("입력 비교: 삭제와 공백", () => {
    expect(diffInput("abc", "ab")).toEqual({ keep: 2, added: [], imeSwap: false });
    expect(diffInput("a", "a b")).toEqual({ keep: 1, added: [NB, "b"], imeSwap: false });
  });
  it("같은 단어에 이어 붙일지", () => {
    expect(joinsPrevious("가", "나")).toBe(true);
    expect(joinsPrevious(NB, "나")).toBe(false);
    expect(joinsPrevious("가", NB)).toBe(false);
    expect(joinsPrevious(undefined, "나")).toBe(false);
  });
});
