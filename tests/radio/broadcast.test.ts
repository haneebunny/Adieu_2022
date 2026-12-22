import { describe, expect, it } from "vitest";
import { allPhotos, cornersOf, lightStyleFor, photoPlan, skyFromAnswers, splitQuotes, toBeats } from "../../src/features/radio/broadcast";
import type { Segment } from "../../src/features/radio/radioScript";
import { skyPointFor } from "../../src/features/journal/sky/skyStore";

const line = (corner: number, id: string, text = id): Segment => ({ corner, id, kind: "line", text });

describe("toBeats", () => {
  const segs: Segment[] = [
    line(1, "1-1"),
    line(2, "2-3"),
    line(2, "2-4-0"),
    line(2, "2-4-1"),
    line(2, "2-4-2"),
    line(2, "2-5"),
    { corner: 4, id: "4-player", kind: "player", title: "곡", videoId: null },
    line(9, "9-6-first"),
    line(9, "9-8"),
    { corner: 9, id: "9-share", kind: "share" },
  ];
  const beats = toBeats(segs);
  const ids = beats.map((b) => b.segments.map((s) => s.id));

  it("같은 목록 묶음(2-4-n)을 한 Beat로 합친다", () => {
    expect(ids).toContainEqual(["2-4-0", "2-4-1", "2-4-2"]);
    expect(ids[1]).toEqual(["2-3"]);
    expect(ids[3]).toEqual(["2-5"]);
  });

  it("player와 share는 각자 Beat다", () => {
    expect(ids).toContainEqual(["4-player"]);
    expect(ids[ids.length - 1]).toEqual(["9-share"]);
  });

  it("숫자가 아닌 꼬리(9-6-first)는 묶지 않는다", () => {
    expect(ids).toContainEqual(["9-6-first"]);
    expect(beats).toHaveLength(8);
  });

  it("Beat의 corner는 첫 segment의 corner다", () => {
    expect(beats.map((b) => b.corner)).toEqual([1, 2, 2, 2, 4, 9, 9, 9]);
  });

  it("앞부분이 다른 목록은 따로 묶는다", () => {
    const b = toBeats([line(2, "2-4-0"), line(2, "2-4-1"), line(5, "5-9-0"), line(5, "5-9-1")]);
    expect(b.map((x) => x.segments.length)).toEqual([2, 2]);
  });
});

describe("cornersOf", () => {
  it("나온 순서대로 중복 없이", () => {
    const beats = [3, 1, 1, 2, 3, 9].map((corner) => ({ corner, segments: [] as Segment[] }));
    expect(cornersOf(beats)).toEqual([3, 1, 2, 9]);
  });
});

describe("splitQuotes", () => {
  it("따옴표 안쪽만 quoted이고 따옴표 문자는 밖에 둔다", () => {
    expect(splitQuotes('제목은 "버텼다".')).toEqual([
      { text: '제목은 "', quoted: false },
      { text: "버텼다", quoted: true },
      { text: '".', quoted: false },
    ]);
  });

  it("따옴표가 두 쌍이면 둘 다 quoted", () => {
    const parts = splitQuotes('작년엔 "달렸다", 올해는 "버텼다". 끝');
    expect(parts.filter((p) => p.quoted).map((p) => p.text)).toEqual(["달렸다", "버텼다"]);
    expect(parts.map((p) => p.text).join("")).toBe('작년엔 "달렸다", 올해는 "버텼다". 끝');
  });

  it("짝이 안 맞으면 전체가 quoted=false", () => {
    expect(splitQuotes('"하나" 그리고 "둘')).toEqual([{ text: '"하나" 그리고 "둘', quoted: false }]);
  });

  it("따옴표가 없으면 그대로", () => {
    expect(splitQuotes("그냥 말")).toEqual([{ text: "그냥 말", quoted: false }]);
  });
});

describe("skyFromAnswers", () => {
  const answers = { answer1: "버텼다", answer2: "  ", answer3: [], answer4: ["엄마"], answer10: "곡", name: "지우", answer25: "x" };

  it("빈 답(공백 문자열, 빈 배열)과 범위 밖 키를 건너뛴다", () => {
    expect(Object.keys(skyFromAnswers(answers))).toEqual(["answer1", "answer4", "answer10"]);
  });

  it("마지막 질문(answer24)까지 하늘에 넣는다(ANSWER_COUNT)", () => {
    expect(Object.keys(skyFromAnswers({ answer24: "알게 된 것" }))).toEqual(["answer24"]);
  });

  it("숫자 순서대로 skyPointFor로 쌓는다", () => {
    const map = skyFromAnswers(answers);
    const a1 = skyPointFor("answer1", {});
    const a4 = skyPointFor("answer4", { answer1: a1 });
    expect(map.answer1).toEqual(a1);
    expect(map.answer4).toEqual(a4);
    expect(map.answer10).toEqual(skyPointFor("answer10", { answer1: a1, answer4: a4 }));
  });

  it("같은 입력이면 같은 결과", () => {
    expect(skyFromAnswers(answers)).toEqual(skyFromAnswers({ ...answers }));
  });
});

describe("photoPlan", () => {
  const more = (n: number) => Array.from({ length: n }, (_, i) => `m${i}`);

  it("사진이 없으면 모두 비어 있다", () => {
    expect(photoPlan(null, 3)).toEqual({ main: null, scenes: [], pile: [] });
  });

  it("more 0장", () => {
    expect(photoPlan({ main: "M", more: [] }, 3)).toEqual({ main: "M", scenes: [], pile: [] });
  });

  it("more 2장은 모두 scenes", () => {
    expect(photoPlan({ main: "M", more: more(2) }, 3)).toEqual({ main: "M", scenes: ["m0", "m1"], pile: [] });
  });

  it("more 3장은 모두 scenes", () => {
    expect(photoPlan({ main: "M", more: more(3) }, 3)).toEqual({ main: "M", scenes: ["m0", "m1", "m2"], pile: [] });
  });

  it("more 7장이면 나머지 4장이 pile이고 대표 사진은 pile에 없다", () => {
    const plan = photoPlan({ main: "M", more: more(7) }, 3);
    expect(plan.scenes).toEqual(["m0", "m1", "m2"]);
    expect(plan.pile).toEqual(["m3", "m4", "m5", "m6"]);
    expect(plan.pile).not.toContain("M");
  });

  it("명장면 목록이 짧으면 남는 scenes 사진이 pile 앞으로 간다(사진이 빠지지 않는다)", () => {
    const expected: Record<number, { scenes: string[]; pile: string[] }> = {
      0: { scenes: [], pile: ["m0", "m1", "m2", "m3", "m4", "m5", "m6"] },
      1: { scenes: ["m0"], pile: ["m1", "m2", "m3", "m4", "m5", "m6"] },
      2: { scenes: ["m0", "m1"], pile: ["m2", "m3", "m4", "m5", "m6"] },
      3: { scenes: ["m0", "m1", "m2"], pile: ["m3", "m4", "m5", "m6"] },
    };
    [0, 1, 2, 3].forEach((n) => {
      const plan = photoPlan({ main: "M", more: more(7) }, n);
      expect({ scenes: plan.scenes, pile: plan.pile }).toEqual(expected[n]);
      const all = plan.scenes.concat(plan.pile);
      expect(all.slice().sort()).toEqual(more(7)); // 모든 사진이 정확히 한 번
    });
  });

  it("목록이 3보다 길어도 scenes는 최대 3장", () => {
    expect(photoPlan({ main: "M", more: more(5) }, 5).scenes).toEqual(["m0", "m1", "m2"]);
  });

  it("대표 사진이 비어 있으면 main은 null", () => {
    expect(photoPlan({ main: "", more: more(1) }, 3).main).toBeNull();
  });
});

describe("lightStyleFor", () => {
  it("3-6은 dim, 3-2~3-7의 나머지는 warm, 그 밖은 normal", () => {
    expect(lightStyleFor("3-6")).toBe("dim");
    ["3-2", "3-3", "3-4", "3-5", "3-7"].forEach((id) => expect(lightStyleFor(id)).toBe("warm"));
    ["3-1", "3-8", "3-empty", "1-3", "2-4-0", "4-player", "13-2"].forEach((id) => expect(lightStyleFor(id)).toBe("normal"));
  });
  it("고마운 사람 차트의 순위 칸은 warm, 소개·뜸·맺음과 '없는' 줄은 normal", () => {
    ["3-7-rank-5", "3-7-rank-2", "3-7-rank-1"].forEach((id) => expect(lightStyleFor(id)).toBe("warm"));
    ["3-7-intro", "3-7-drumroll", "3-7-outro", "3-5-none", "3-6-none", "3-7-rank-x"].forEach((id) =>
      expect(lightStyleFor(id)).toBe("normal")
    );
  });
});

describe("allPhotos", () => {
  it("대표, 장면 사진, 나머지 순서로 모은다", () => {
    const plan = photoPlan({ main: "m", more: ["a", "b", "c", "d", "e"] }, 3);
    expect(allPhotos(plan)).toEqual(["m", "a", "b", "c", "d", "e"]);
  });

  it("대표가 없으면 장면 사진부터 시작한다", () => {
    expect(allPhotos(photoPlan({ more: ["a", "b"] }, 1))).toEqual(["a", "b"]);
  });

  it("겹치는 주소와 빈 값은 한 번만, 또는 빼고 넣는다", () => {
    expect(allPhotos({ main: "a", scenes: ["a", "", "b"], pile: ["b", "c", null as unknown as string] })).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("사진이 없으면 빈 목록이다", () => {
    expect(allPhotos(photoPlan(null, 3))).toEqual([]);
  });
});
