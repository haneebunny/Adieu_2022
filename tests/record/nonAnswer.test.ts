import { describe, expect, it } from "vitest";
import { isNonAnswer } from "../../src/features/record/nonAnswer";

describe("isNonAnswer", () => {
  it("없다는 뜻의 답", () => {
    [
      "없는 것 같아...",
      "없는 것 같아",
      "없는거같아요",
      "없을 것 같다",
      "없다",
      "없어",
      "없어요!",
      "없음",
      "없음.",
      "없습니다",
      "없었어",
      "딱히",
      "딱히...",
      "딱히 없음",
      "딱히 없는 듯",
      "글쎄",
      "글쎄요..",
      "음.. 글쎄",
      "모르겠어",
      "모르겠다 ㅠㅠ",
      "잘 모르겠어요",
      "몰라",
      "모름",
      "기억이 안 나",
      "기억이 안나요",
      "생각이 안 남",
      "떠오르는 사람이 없네",
      "생각나는 게 없어",
      "그런 사람 없음",
      "아직 없어",
      "올해는 없었다",
      "-",
      "--",
      "x",
      "X",
      "..",
      "...",
      "?",
      "ㅁㄹ",
      "패스",
      "N/A",
      "none",
      "  없음  ",
      "음... 이건 없는 것 같아",
      "음… 이건 없는 것 같아..",
      "그건 딱히 없어",
      "솔직히 잘 모르겠어",
      "난 없는 듯",
    ].forEach((t) => expect(isNonAnswer(t), t).toBe(true));
  });

  it("진짜 답은 그대로", () => {
    [
      "엄마",
      "민지",
      "없던 용기가 생긴 날",
      "걱정 없이 잔 날",
      "딱히 기대 안 했는데 붙은 시험",
      "글쎄라는 노래",
      "잘 지내",
      "모르는 사람이 길을 알려 줌",
      "x표 친 달력",
      "버텼다",
      "기억에 남는 여행",
      "떡볶이",
    ].forEach((t) => expect(isNonAnswer(t), t).toBe(false));
  });

  it("빈 답과 문자열이 아닌 값은 false(빈 답은 그냥 빈 답)", () => {
    expect(isNonAnswer("")).toBe(false);
    expect(isNonAnswer("   ")).toBe(false);
    expect(isNonAnswer(undefined)).toBe(false);
    expect(isNonAnswer(["없음"])).toBe(false);
  });
});
