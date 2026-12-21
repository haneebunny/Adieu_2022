# 화면 개편(밤의 일기장과 반딧불) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 질문형 회고 화면을 "어두운 밤 그림 + 양피지 + 반딧불이 써 주는 글씨"로 바꾼다. 범위는 첫 화면, 목차, 장 표지, 한 장에 질문 하나, 사진, 마치며, 마지막 장면이다. 저장·제출·라디오 로직은 그대로 둔다.

**Architecture:**
- 테스트할 수 있는 순수 모듈을 먼저 만든다: 질문 데이터, 진행 계산, 스프링, 글자 비교, 하늘 빛 위치.
- 그 위에 DOM 엔진 `InkWriter`(rAF 루프 하나, transform·opacity만 변경)와 증발·비행 연출을 만든다.
- 마지막으로 React 화면 컴포넌트를 쌓는다. 화면의 공통 틀은 `JournalFrame`(배경·하늘·위쪽 막대)이다.

**Tech Stack:** Next.js 13.5 Pages Router, React 18, TypeScript 4.8, CSS Modules + 전역 CSS(`styles/journal.css`), vitest 2, playwright-core(수동 측정 스크립트), yarn 1.22.

**Spec:** `docs/superpowers/specs/2026-12-21-journal-redesign-design.md`
**확정 시안:** `docs/superpowers/specs/mockups/2026-12-21-flow-v8.html`, `docs/superpowers/specs/mockups/2026-12-21-finale-v4.html`

## Global Constraints

- yarn 1.22만 쓴다. TS 4.8이므로 `satisfies`를 쓰지 않는다. `strictNullChecks`가 false라서, 결과 타입을 좁힐 때는 `x.ok === false`처럼 비교한다.
- 모바일 세로 화면(390×844)이 기준이다. 입력 글자는 16px 이상, 터치 영역은 44px 이상이다.
- **글꼴:** 제목·질문은 `"Nanum Myeongjo"` 700/800, 그 밖은 `"Gowun Batang"` 400/700이다. Google Fonts에서 `display=swap`으로 불러온다. `Ownglyph_ParkDaHyun`은 전역에서 뺀다.
- **색**

  | 쓰임 | 값 |
  |---|---|
  | 배경 | `#070605` |
  | 크림 | `#f3e6c8` |
  | 장 이름 | `#7a5a32` |
  | 버튼 | `#2a1c0e` 바탕 + 크림 글자 |
  | 젖은 잉크 | `#5a3a08` + `text-shadow 0 0 4px rgba(255,200,90,.85)` |
  | 마른 질문 | `#1f2746` |
  | 마른 답 | `#2b1d0f` |
  | 마른 반응 문구 | `#7a4c1c` |

- **글자당 시간**

  | | 한글 | 그 외 | 문장부호 | 띄어쓰기 |
  |---|---|---|---|---|
  | 질문 | 85ms | 68ms | 55ms | 60ms |
  | 입력 | 120ms | 90ms | 60ms | 60ms |

  모두 ±10% 무작위 편차를 둔다.
- **스프링**: `a = w²(목표−x) − 2w·v`.

  | | 글자에 닿아 쓰는 중 | 이동 중 |
  |---|---|---|
  | 질문 | w 40, 최고 속도 760px/s | w 18, 최고 속도 900px/s |
  | 입력 | w 30, 최고 속도 520px/s | w 13, 최고 속도 760px/s |

- **이동 시간**: 거리가 14px를 넘을 때만 따로 둔다. 질문 `min(180, 50+거리×1.1)`ms, 입력 `min(280, 80+거리×1.6)`ms.
- **저장 키(바꾸지 않음)**: `answer1~23`(목록은 JSON 배열 문자열), `name`, `draftId`, `previousPublicId`, `photoItems2026`
- **저장 키(새로 추가)**: `sky2026`(하늘 빛), `journalPassed2026`(지나간 질문)
- **배경 그림**: `/img/river_N.webp`(폭 1200, 품질 80). 원본 PNG는 지우지 않는다.
- **양피지**: 휴대폰은 `/img/journal/parchment-720.webp`, 폭 600px 이상은 `/img/journal/parchment.webp`
- **엔진 동작**: 매 프레임 `filter`를 바꾸지 않는다. 화면이 가려지면(`visibilitychange`) 루프를 멈춘다.
- **동작 줄이기**(`prefers-reduced-motion: reduce`): 반딧불, 꼬리, 불티를 끈다. 글자는 0.3초 페이드로 나타나고, 빛은 날지 않고 제자리에 생긴다. 마지막 장면은 2초 페이드로 줄인다.

---

## File Structure

| 경로 | 책임 |
|---|---|
| `pages/_document.tsx` | 글꼴 링크, `lang="ko"` |
| `styles/globals.css` | 전역 글꼴을 고운바탕으로 |
| `styles/journal.css` | 엔진이 쓰는 전역 클래스(`j-*`): 글자, 반딧불, 별 |
| `src/components/common/layout/Layout.tsx` | `/river` 아래에서 숫자 내비게이션 숨김 |
| `public/img/river_{0,2,3,4,5,6}.webp` | 모바일용 배경 |
| `src/features/journal/questions.ts` | 질문 23개, 장 정보 |
| `src/features/journal/progress.ts` | 답 읽기·저장, 지나간 질문, 다음 위치, 이어 쓰기 |
| `src/features/journal/ink/motion.ts` | 글자당 시간, 스프링 값, 획 목표점, 드러남 % |
| `src/features/journal/ink/spring.ts` | 임계 감쇠 스프링 한 단계 |
| `src/features/journal/ink/glyphs.ts` | 띄어쓰기 처리, 단어 나누기, 입력 비교 |
| `src/features/journal/ink/inkWriter.ts` | DOM 엔진: 작업 큐, 루프, 반딧불·꼬리·불티 |
| `src/features/journal/ink/hooks.ts` | `useInkWriter`, `useReducedMotion` |
| `src/features/journal/sky/skyStore.ts` | 빛 위치, 저장, 구독 |
| `src/features/journal/sky/evaporate.ts` | 답 증발, 반딧불 비행 |
| `src/features/journal/components/journal.module.css` | 화면 레이아웃 스타일 |
| `src/features/journal/components/JournalFrame.tsx` | 배경, 어둡게, 하늘, 위쪽 막대 |
| `src/features/journal/components/ChapterCover.tsx` | 장 표지 |
| `src/features/journal/components/InkField.tsx` | 투명 textarea와 반딧불 글자 표시 |
| `src/features/journal/components/QuestionSheet.tsx` | 질문 한 장의 전체 흐름 |
| `src/features/journal/ChapterPage.tsx` | 1~5장 화면 |
| `src/features/journal/CoverPage.tsx` | 첫 화면 |
| `src/features/journal/ContentsPage.tsx` | 목차 |
| `src/features/journal/PhotoPage.tsx` | 6장 사진 |
| `src/features/journal/SealPage.tsx` | 마치며(제출) |
| `src/features/journal/finale/Finale.tsx` | 마지막 장면 캔버스 |
| `pages/river/index.tsx`, `contents.tsx`, `1~5/index.tsx`, `6/index.tsx`, `end/index.tsx`, `finale/[publicId].tsx` | 라우팅 |
| `scripts/chrome-path.mjs`, `scripts/e2e-journal.mjs`, `scripts/measure-firefly.mjs` | 브라우저 자동 확인 |

**지울 파일**
- `src/components/unit/question/` 아래: `Question.tsx`, `Question1.tsx`~`Question6.tsx`, `Question_end.tsx`
- `src/components/common/skip/SkipButton.tsx`
- 사용처가 없으면 `Question.styles.tsx`

---

### Task 1: 기반 — 글꼴, 전역 스타일, 레이아웃, WebP 배경

**Files:**
- Create: `pages/_document.tsx`, `styles/journal.css`, `public/img/river_{0,2,3,4,5,6}.webp`
- Modify: `styles/globals.css`, `pages/_app.tsx`, `src/components/common/layout/Layout.tsx`

**Interfaces:**
- Produces: 전역 클래스 `j-w`, `j-g`, `j-active`, `j-done`, `j-dry`, `j-fade`, `j-ink-q`, `j-ink-a`, `j-ink-r`, `j-ff`, `j-dot`, `j-orb`, `j-star`, `j-born`. 그림 경로 `/img/river_N.webp`

- [ ] **Step 1: `pages/_document.tsx` 작성**

```tsx
import { Head, Html, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="ko">
      <Head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Nanum+Myeongjo:wght@700;800&display=swap"
          rel="stylesheet"
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
```

- [ ] **Step 2: 전역 글꼴 교체**

`styles/globals.css`의 `html, body` 안에 있는 `font-family: "Ownglyph_ParkDaHyun", …, sans-serif;` 선언(9~11행, 세 줄)을 통째로 아래 한 줄로 바꾼다:

```css
  font-family: "Gowun Batang", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", serif;
```

같은 파일에서 `@font-face { font-family: "Ownglyph_ParkDaHyun"; … }` 블록(5줄 정도)을 지운다. 다른 `@font-face`는 그대로 둔다.

- [ ] **Step 3: `styles/journal.css` 작성**

```css
/* 반딧불 엔진이 클래스 이름으로 직접 붙이는 전역 스타일 */
.j-w { display: inline-block; white-space: nowrap; }
.j-g {
  display: inline-block; opacity: 0; color: #5a3a08;
  text-shadow: 0 0 4px rgba(255, 200, 90, 0.85), 0 0 1px rgba(90, 58, 8, 0.9);
  transition: color 1.6s ease, text-shadow 1.6s ease;
}
.j-g.j-active {
  opacity: 1;
  -webkit-mask-image: linear-gradient(90deg, #000 calc(var(--p, -10) * 1% - 10%), transparent calc(var(--p, -10) * 1% + 3%));
  mask-image: linear-gradient(90deg, #000 calc(var(--p, -10) * 1% - 10%), transparent calc(var(--p, -10) * 1% + 3%));
}
.j-g.j-done { opacity: 1; }
.j-g.j-fade { animation: j-fade 0.3s ease-out both; }
@keyframes j-fade { from { opacity: 0; } to { opacity: 1; } }
.j-ink-q .j-g.j-dry { color: #1f2746; text-shadow: 0 0 0.3px rgba(31, 39, 70, 0.5); }
.j-ink-a .j-g.j-dry { color: #2b1d0f; text-shadow: none; }
.j-ink-r .j-g.j-dry { color: #7a4c1c; text-shadow: none; }

.j-ff, .j-dot, .j-orb { position: absolute; left: 0; top: 0; border-radius: 50%; pointer-events: none; opacity: 0; will-change: transform, opacity; }
.j-ff { width: 7px; height: 7px; margin: -3.5px 0 0 -3.5px; background: #fffbe6; z-index: 30;
  box-shadow: 0 0 10px 4px rgba(255, 220, 130, 0.9), 0 0 30px 12px rgba(255, 190, 80, 0.35); }
.j-dot { width: 4px; height: 4px; margin: -2px 0 0 -2px; background: #ffe9a8; z-index: 29;
  box-shadow: 0 0 6px 2px rgba(255, 210, 120, 0.6); }
.j-orb { width: 8px; height: 8px; margin: -4px 0 0 -4px; background: #fffbe6; z-index: 35;
  box-shadow: 0 0 14px 6px rgba(255, 220, 130, 0.85), 0 0 40px 16px rgba(255, 190, 80, 0.35); }

.j-star { position: absolute; width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; border-radius: 50%;
  background: #fff0b8; box-shadow: 0 0 10px 4px rgba(255, 214, 110, 0.55);
  animation: j-tw 3.2s ease-in-out infinite alternate; }
.j-star.j-born { animation: j-born 1.2s ease-out, j-tw 3.2s 1.2s ease-in-out infinite alternate; }
@keyframes j-tw { from { opacity: 0.55; transform: scale(0.85); } to { opacity: 1; transform: scale(1.1); } }
@keyframes j-born { 0% { transform: scale(1.5); box-shadow: 0 0 16px 7px rgba(255, 224, 140, 0.75); } 100% { transform: scale(1); } }

@media (prefers-reduced-motion: reduce) {
  .j-star, .j-star.j-born { animation: none; }
}
```

`pages/_app.tsx`의 `import "../styles/globals.css";` 다음 줄에 추가한다:

```tsx
import "../styles/journal.css";
```

- [ ] **Step 4: `/river` 아래에서 숫자 내비게이션 숨기기**

`src/components/common/layout/Layout.tsx`에서 `{!router.pathname.includes("ending_credit") && (`를 아래로 바꾼다:

```tsx
      {!(router.pathname.startsWith("/river") || router.pathname.startsWith("/preview")) && (
```

- [ ] **Step 5: 배경 WebP 만들기**

Run:

```bash
python3 -I -c "
from PIL import Image
for n in [0,2,3,4,5,6]:
    im = Image.open(f'public/img/river_{n}.png').convert('RGB')
    im.thumbnail((1200, 1200), Image.LANCZOS)
    im.save(f'public/img/river_{n}.webp', 'WEBP', quality=80, method=6)
import os; print({f: os.path.getsize('public/img/'+f)//1024 for f in os.listdir('public/img') if f.endswith('.webp')})"
```

Expected: `river_*.webp` 6개가 생기고, 각 300KB 이하다.

- [ ] **Step 6: 확인**

Run: `npx tsc --noEmit && yarn -s test && yarn build`
Expected: 타입 오류 없음, 테스트 79개 통과, 빌드 성공

Run: `yarn dev` 후 `http://localhost:3000/`을 연다.
Expected: 첫 페이지 글꼴이 고운바탕으로 보인다(손글씨가 아님).

- [ ] **Step 7: Commit**

```bash
git add pages/_document.tsx pages/_app.tsx styles/globals.css styles/journal.css src/components/common/layout/Layout.tsx public/img/river_*.webp
git commit -m "chore: 명조·고운바탕 글꼴, 반딧불 전역 스타일, 모바일용 WebP 배경"
```

---

### Task 2: 질문 데이터와 진행 계산

**Files:**
- Create: `src/features/journal/questions.ts`, `src/features/journal/progress.ts`
- Test: `tests/journal/questions.test.ts`, `tests/journal/progress.test.ts`

**Interfaces:**
- Consumes: `KV`(`src/features/record/storage.ts`), `loadStoredPhotos`, `toPhotos`(`src/features/photoUpload/photoStorage.ts`)
- Produces:
  - `type ChapterNo = 1 | 2 | 3 | 4 | 5`
  - `type QuestionKind = { type: "text" } | { type: "list"; count: number }`
  - `type Question = { key: string; chapter: ChapterNo; prompt: string; reaction: string; kind: QuestionKind; placeholder?: string }`
  - `type ChapterInfo = { no: number; title: string; english: string; image: string; href: string }`
  - `QUESTIONS: Question[]`, `QUESTION_CHAPTERS: ChapterInfo[]`, `PHOTO_CHAPTER`, `CLOSING_CHAPTER`
  - `questionsOf(ch: ChapterNo): Question[]`, `chapterInfo(no: number): ChapterInfo`, `chapterLabel(info: ChapterInfo): string`
  - `PASSED_KEY = "journalPassed2026"`
  - `readAnswer(s: KV, q: Question): string | string[]`, `saveAnswer(s: KV, q: Question, v: string | string[]): void`, `isAnswered(s: KV, q: Question): boolean`
  - `loadPassed(s: KV): string[]`, `markPassed(s: KV, key: string): void`
  - `chapterStatus(s: KV, ch: ChapterNo): { answered: boolean[]; passedAll: boolean }`
  - `resumeIndex(s: KV, ch: ChapterNo): number`
  - `afterQuestion(ch: ChapterNo, index: number): string`
  - `photosComplete(s: KV): boolean`
  - `resumeHref(s: KV): string`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/journal/questions.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { chapterInfo, chapterLabel, CLOSING_CHAPTER, PHOTO_CHAPTER, QUESTIONS, questionsOf } from "../../src/features/journal/questions";

describe("questions", () => {
  it("answer1~23이 순서대로 하나씩", () => {
    expect(QUESTIONS.map((q) => q.key)).toEqual(Array.from({ length: 23 }, (_, i) => `answer${i + 1}`));
  });
  it("장별 질문 키", () => {
    expect(questionsOf(1).map((q) => q.key)).toEqual(["answer1", "answer2", "answer3"]);
    expect(questionsOf(2).map((q) => q.key)).toEqual(["answer4", "answer5", "answer6", "answer7", "answer8", "answer9"]);
    expect(questionsOf(3).map((q) => q.key)).toEqual(["answer10", "answer11", "answer12", "answer13", "answer14"]);
    expect(questionsOf(4).map((q) => q.key)).toEqual(["answer15", "answer16", "answer17", "answer18"]);
    expect(questionsOf(5).map((q) => q.key)).toEqual(["answer19", "answer20", "answer21", "answer22", "answer23"]);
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
```

`tests/journal/progress.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  afterQuestion, chapterStatus, isAnswered, loadPassed, markPassed, photosComplete, readAnswer, resumeHref, resumeIndex, saveAnswer,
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
    expect(afterQuestion(5, 4)).toBe("/river/6");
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
```

- [ ] **Step 2: 실패 확인**

Run: `yarn -s test tests/journal`
Expected: FAIL(모듈 없음)

- [ ] **Step 3: `src/features/journal/questions.ts` 작성**

```ts
export type ChapterNo = 1 | 2 | 3 | 4 | 5;
export type QuestionKind = { type: "text" } | { type: "list"; count: number };
export type Question = { key: string; chapter: ChapterNo; prompt: string; reaction: string; kind: QuestionKind; placeholder?: string };
export type ChapterInfo = { no: number; title: string; english: string; image: string; href: string };

const T: QuestionKind = { type: "text" };
const L = (count: number): QuestionKind => ({ type: "list", count });

export const QUESTIONS: Question[] = [
  { key: "answer1", chapter: 1, prompt: "2026년을 한 마디로 말하면?", reaction: "수고했어요.", kind: T },
  { key: "answer2", chapter: 1, prompt: "이런 순간, 나는 행운이라고 느꼈어.", reaction: "그리고,", kind: T },
  { key: "answer3", chapter: 1, prompt: "올해 최고의 순간 TOP 3를 꼽자면...", reaction: "이런 순간들이 행복했어.", kind: L(3) },
  { key: "answer4", chapter: 2, prompt: "가장 자주 연락한 사람은 누구였을까? 통화 목록을 살펴보자.", reaction: "이렇게 연락을 많이 했다니!", kind: T },
  { key: "answer5", chapter: 2, prompt: "나에게 가장 큰 영향을 준 사람은?", reaction: "어떤 영향을 받았는데?", kind: T },
  { key: "answer6", chapter: 2, prompt: "올해 새로 친해진 사람은?", reaction: "올해도 누군가를 얻었지!", kind: T },
  { key: "answer7", chapter: 2, prompt: "나에게 생각지도 못한 관심을 준 사람은,", reaction: "고마운 사람이여!", kind: T },
  { key: "answer8", chapter: 2, prompt: "연락하고 싶은데 못 한 사람, 아쉬움이 남는 사람이 있다면?", reaction: "왜 아쉬움이 남아?", kind: T },
  { key: "answer9", chapter: 2, prompt: "고마운 사람 TOP 5", reaction: "고마운 사람이 그렇게나 많다니!", kind: L(5) },
  { key: "answer10", chapter: 3, prompt: "올해 가장 많이 들은 노래는? (연말 결산 기능을 참고해 봐!)", reaction: "어떤 가수의 노래를 제일 많이 들었을까?", kind: T, placeholder: "예: 아이유 - 밤편지" },
  { key: "answer11", chapter: 3, prompt: "올해의 노래 TOP 3만 꼽자면?", reaction: "흠 이 세 개에서 어떤 향이 나는 것 같아?", kind: L(3) },
  { key: "answer12", chapter: 3, prompt: "올해 가장 좋았던 영상은? 링크를 붙여도 좋아!", reaction: "어떤 사람한텐 youtube 기록이 완전 비밀이기도 하대", kind: T },
  { key: "answer13", chapter: 3, prompt: "가장 큰 영향을 미친 영상이 있어?", reaction: "없을 수도 있지...", kind: T },
  { key: "answer14", chapter: 3, prompt: "2027년에 들을 첫 곡은?", reaction: "가취 들어요~~~", kind: T, placeholder: "예: 가수 - 곡" },
  { key: "answer15", chapter: 4, prompt: "올해의 책을 하나 꼽는다면? (안 읽었어도 괜찮아!)", reaction: "올해의 책이구나!", kind: T },
  { key: "answer16", chapter: 4, prompt: "내년에 읽을 책 하나만 써보자! 내년에 꼭 읽어야해.", reaction: "꼭 읽어야지!", kind: T },
  { key: "answer17", chapter: 4, prompt: "올해의 영화 하나만! 딱 떠오르는 것, 아니면 너를 울렸던 것 ~", reaction: "없다고 하지마", kind: T },
  { key: "answer18", chapter: 4, prompt: "내년에 보고 싶은 영화나 기다리는 영화 있어?", reaction: "가치볼래?우하하", kind: T },
  { key: "answer19", chapter: 5, prompt: "올해의 소울푸드 소개 좀 시켜줘", reaction: "사줘", kind: T },
  { key: "answer20", chapter: 5, prompt: "칭찬받았거나 들었던 얘기 중에 좋았던 거 있어?! 나만 있나? 난 캡쳐본도 있어", reaction: "증빙자료 있지?!", kind: T },
  { key: "answer21", chapter: 5, prompt: "올해의 취미는 뭐였어?", reaction: "취미가 멋진데!", kind: T },
  { key: "answer22", chapter: 5, prompt: "올해 새로 시작한 취미가 있어?", reaction: "취미가 생겼구나!", kind: T },
  { key: "answer23", chapter: 5, prompt: "내년엔 어떤 걸 도전해보고 싶어? 커리어적으로 말고 just for fun~", reaction: "나도 가취해", kind: T },
];

export const QUESTION_CHAPTERS: ChapterInfo[] = [
  { no: 1, title: "올해의 순간", english: "CHAPTER ONE", image: "/img/river_0.webp", href: "/river/1" },
  { no: 2, title: "사람", english: "CHAPTER TWO", image: "/img/river_2.webp", href: "/river/2" },
  { no: 3, title: "노래와 영상", english: "CHAPTER THREE", image: "/img/river_3.webp", href: "/river/3" },
  { no: 4, title: "책과 영화", english: "CHAPTER FOUR", image: "/img/river_4.webp", href: "/river/4" },
  { no: 5, title: "맛과 취미", english: "CHAPTER FIVE", image: "/img/river_5.webp", href: "/river/5" },
];
export const PHOTO_CHAPTER: ChapterInfo = { no: 6, title: "사진", english: "CHAPTER SIX", image: "/img/river_6.webp", href: "/river/6" };
export const CLOSING_CHAPTER: ChapterInfo = { no: 7, title: "마치며", english: "EPILOGUE", image: "/img/river_6.webp", href: "/river/end" };

export function questionsOf(ch: ChapterNo): Question[] {
  return QUESTIONS.filter((q) => q.chapter === ch);
}

export function chapterInfo(no: number): ChapterInfo {
  if (no === 6) return PHOTO_CHAPTER;
  if (no === 7) return CLOSING_CHAPTER;
  return QUESTION_CHAPTERS[no - 1];
}

export function chapterLabel(info: ChapterInfo): string {
  return info.no === 7 ? info.title : `${info.no}장 · ${info.title}`;
}
```

- [ ] **Step 4: `src/features/journal/progress.ts` 작성**

```ts
import { loadStoredPhotos, toPhotos } from "../photoUpload/photoStorage";
import { MIN_MORE } from "../photoUpload/uploadQueue";
import type { KV } from "../record/storage";
import { ChapterNo, Question, questionsOf } from "./questions";

export const PASSED_KEY = "journalPassed2026";

function listCount(q: Question): number {
  return q.kind.type === "list" ? q.kind.count : 1;
}

export function readAnswer(s: KV, q: Question): string | string[] {
  const raw = s.getItem(q.key) || "";
  if (q.kind.type === "text") return raw;
  let arr: unknown[] = [];
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    arr = Array.isArray(parsed) ? parsed : [raw];
  } catch {
    arr = raw ? [raw] : [];
  }
  return Array.from({ length: listCount(q) }, (_, i) => (typeof arr[i] === "string" ? (arr[i] as string) : ""));
}

export function saveAnswer(s: KV, q: Question, v: string | string[]): void {
  if (q.kind.type === "text") {
    s.setItem(q.key, typeof v === "string" ? v : v.join(" "));
    return;
  }
  const arr = Array.isArray(v) ? v : [v];
  s.setItem(q.key, JSON.stringify(Array.from({ length: listCount(q) }, (_, i) => arr[i] || "")));
}

export function isAnswered(s: KV, q: Question): boolean {
  const v = readAnswer(s, q);
  return Array.isArray(v) ? v.some((x) => x.trim() !== "") : v.trim() !== "";
}

export function loadPassed(s: KV): string[] {
  try {
    const parsed = JSON.parse(s.getItem(PASSED_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function markPassed(s: KV, key: string): void {
  const list = loadPassed(s);
  if (list.indexOf(key) < 0) s.setItem(PASSED_KEY, JSON.stringify(list.concat(key)));
}

export function chapterStatus(s: KV, ch: ChapterNo): { answered: boolean[]; passedAll: boolean } {
  const passed = loadPassed(s);
  const qs = questionsOf(ch);
  return { answered: qs.map((q) => isAnswered(s, q)), passedAll: qs.every((q) => passed.indexOf(q.key) >= 0) };
}

export function resumeIndex(s: KV, ch: ChapterNo): number {
  const passed = loadPassed(s);
  const i = questionsOf(ch).findIndex((q) => passed.indexOf(q.key) < 0);
  return i < 0 ? 0 : i;
}

export function afterQuestion(ch: ChapterNo, index: number): string {
  if (index + 1 < questionsOf(ch).length) return `/river/${ch}?q=${index + 1}`;
  return ch < 5 ? `/river/${ch + 1}` : "/river/6";
}

export function photosComplete(s: KV): boolean {
  const photos = toPhotos(loadStoredPhotos(s));
  return !!photos && photos.more.length >= MIN_MORE;
}

export function resumeHref(s: KV): string {
  for (const ch of [1, 2, 3, 4, 5] as ChapterNo[]) {
    if (!chapterStatus(s, ch).passedAll) return `/river/${ch}`;
  }
  return photosComplete(s) ? "/river/end" : "/river/6";
}
```

- [ ] **Step 5: 통과 확인**

Run: `yarn -s test tests/journal && npx tsc --noEmit`
Expected: PASS, 타입 오류 없음

- [ ] **Step 6: Commit**

```bash
git add src/features/journal/questions.ts src/features/journal/progress.ts tests/journal
git commit -m "feat: 일기장 질문 데이터와 진행 계산(이어 쓰기, 다음 장)"
```

---

### Task 3: 반딧불 엔진의 순수 계산 — 움직임, 스프링, 글자

**Files:**
- Create: `src/features/journal/ink/motion.ts`, `src/features/journal/ink/spring.ts`, `src/features/journal/ink/glyphs.ts`
- Test: `tests/journal/motion.test.ts`, `tests/journal/spring.test.ts`, `tests/journal/glyphs.test.ts`

**Interfaces:**
- Produces:
  - `NB`(줄바꿈 없는 공백 ` `)
  - `type WriteSpeed = "script" | "typing"`
  - `type Rect = { l: number; t: number; w: number; h: number }`
  - `isHangul(ch: string): boolean`
  - `glyphDuration(ch: string, speed: WriteSpeed, rand?: () => number): number`
  - `springParams(speed: WriteSpeed, touching: boolean): { w: number; cap: number }`
  - `travelTime(gap: number, speed: WriteSpeed): number`
  - `strokeCount(ch: string): number`
  - `strokeTarget(r: Rect, u: number, strokes: number, phase: number): { x: number; y: number; lift: number }`
  - `revealPercent(penX: number, r: Rect, u: number): number`
  - `type SpringState = { x: number; y: number; vx: number; vy: number }`
  - `stepSpring(s: SpringState, tx: number, ty: number, w: number, cap: number, dtMs: number): SpringState`
  - `toGlyphChars(text: string): string[]`, `splitWords(text: string): string[][]`
  - `type InputDiff = { keep: number; added: string[]; imeSwap: boolean }`
  - `diffInput(prev: string, next: string): InputDiff`
  - `joinsPrevious(prevChar: string | undefined, ch: string): boolean`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/journal/motion.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { glyphDuration, NB, revealPercent, springParams, strokeCount, strokeTarget, travelTime } from "../../src/features/journal/ink/motion";

const mid = () => 0.5; // 편차 1.0배

describe("motion", () => {
  it("글자당 시간", () => {
    expect(glyphDuration("가", "script", mid)).toBe(85);
    expect(glyphDuration("a", "script", mid)).toBe(68);
    expect(glyphDuration("?", "script", mid)).toBe(55);
    expect(glyphDuration(NB, "script", mid)).toBe(60);
    expect(glyphDuration("가", "typing", mid)).toBe(120);
    expect(glyphDuration("a", "typing", mid)).toBe(90);
  });
  it("편차는 ±10%", () => {
    expect(glyphDuration("가", "script", () => 0)).toBeCloseTo(76.5);
    expect(glyphDuration("가", "script", () => 1)).toBeCloseTo(93.5);
  });
  it("스프링 값", () => {
    expect(springParams("script", true)).toEqual({ w: 40, cap: 760 });
    expect(springParams("script", false)).toEqual({ w: 18, cap: 900 });
    expect(springParams("typing", true)).toEqual({ w: 30, cap: 520 });
    expect(springParams("typing", false)).toEqual({ w: 13, cap: 760 });
  });
  it("이동 시간", () => {
    expect(travelTime(10, "script")).toBe(0);
    expect(travelTime(100, "script")).toBe(160);
    expect(travelTime(500, "script")).toBe(180);
    expect(travelTime(100, "typing")).toBe(240);
    expect(travelTime(500, "typing")).toBe(280);
  });
  it("획 수와 목표점", () => {
    expect(strokeCount("가")).toBe(3);
    expect(strokeCount("a")).toBe(1);
    const r = { l: 100, t: 50, w: 20, h: 30 };
    const start = strokeTarget(r, 0, 3, 0);
    expect(start.x).toBeCloseTo(100.8, 1);
    expect(start.y).toBeCloseTo(50 + 30 * 0.66, 5);
    const end = strokeTarget(r, 1, 3, 0);
    expect(end.x).toBeGreaterThan(118);
  });
  it("드러남 %는 반딧불 위치와 시간 중 큰 값, -10~112", () => {
    const r = { l: 0, t: 0, w: 100, h: 20 };
    expect(revealPercent(50, r, 0)).toBe(58);
    expect(revealPercent(0, r, 1)).toBe(100);
    expect(revealPercent(-1000, r, 0)).toBe(-10);
    expect(revealPercent(1000, r, 1)).toBe(112);
  });
});
```

`tests/journal/spring.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { stepSpring } from "../../src/features/journal/ink/spring";

describe("stepSpring", () => {
  it("1초 안에 목표에 수렴한다", () => {
    let s = { x: 0, y: 0, vx: 0, vy: 0 };
    for (let i = 0; i < 60; i++) s = stepSpring(s, 100, 50, 18, 2000, 16.7);
    expect(Math.abs(s.x - 100)).toBeLessThan(0.5);
    expect(Math.abs(s.y - 50)).toBeLessThan(0.5);
  });
  it("속도 상한을 넘지 않는다", () => {
    let s = { x: 0, y: 0, vx: 0, vy: 0 };
    for (let i = 0; i < 20; i++) {
      s = stepSpring(s, 5000, 0, 40, 760, 16.7);
      expect(Math.hypot(s.vx, s.vy)).toBeLessThanOrEqual(760.0001);
    }
  });
  it("dt는 50ms로 자른다", () => {
    const a = stepSpring({ x: 0, y: 0, vx: 0, vy: 0 }, 100, 0, 18, 2000, 50);
    const b = stepSpring({ x: 0, y: 0, vx: 0, vy: 0 }, 100, 0, 18, 2000, 500);
    expect(b).toEqual(a);
  });
});
```

`tests/journal/glyphs.test.ts`:

```ts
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
```

- [ ] **Step 2: 실패 확인**

Run: `yarn -s test tests/journal`
Expected: 새 테스트 3개 파일 FAIL(모듈 없음)

- [ ] **Step 3: 구현**

`src/features/journal/ink/motion.ts`:

```ts
export const NB = " ";
export type WriteSpeed = "script" | "typing";
export type Rect = { l: number; t: number; w: number; h: number };

const PUNCT = /[?!.,~]/;

export function isHangul(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return c >= 0xac00 && c <= 0xd7a3;
}

export function glyphDuration(ch: string, speed: WriteSpeed, rand: () => number = Math.random): number {
  const jitter = 0.9 + rand() * 0.2;
  if (ch === NB || ch === " ") return 60;
  if (PUNCT.test(ch)) return speed === "script" ? 55 : 60;
  const base = isHangul(ch) ? (speed === "script" ? 85 : 120) : speed === "script" ? 68 : 90;
  return base * jitter;
}

export function springParams(speed: WriteSpeed, touching: boolean): { w: number; cap: number } {
  if (speed === "script") return touching ? { w: 40, cap: 760 } : { w: 18, cap: 900 };
  return touching ? { w: 30, cap: 520 } : { w: 13, cap: 760 };
}

export function travelTime(gap: number, speed: WriteSpeed): number {
  if (gap <= 14) return 0;
  return speed === "script" ? Math.min(180, 50 + gap * 1.1) : Math.min(280, 80 + gap * 1.6);
}

export function strokeCount(ch: string): number {
  return isHangul(ch) ? 3 : 1;
}

export function strokeTarget(r: Rect, u: number, strokes: number, phase: number): { x: number; y: number; lift: number } {
  return {
    x: r.l + r.w * (0.04 + 0.92 * u) + Math.sin(u * Math.PI * strokes * 2 + phase) * 1.1,
    y: r.t + r.h * (0.66 - 0.24 * Math.abs(Math.sin(u * Math.PI * strokes + phase * 0.3))),
    lift: 0.9 * Math.max(0, Math.sin(u * Math.PI * strokes * 2)),
  };
}

export function revealPercent(penX: number, r: Rect, u: number): number {
  const byPen = ((penX - r.l) / r.w) * 100 + 8;
  const byTime = ((u - 0.2) / 0.8) * 100;
  return Math.max(-10, Math.min(112, Math.max(byPen, byTime)));
}
```

`src/features/journal/ink/spring.ts`:

```ts
export type SpringState = { x: number; y: number; vx: number; vy: number };

/** 임계 감쇠 스프링 한 단계(반암시적 오일러). dt는 50ms로 자른다. */
export function stepSpring(s: SpringState, tx: number, ty: number, w: number, cap: number, dtMs: number): SpringState {
  const dt = Math.min(50, dtMs) / 1000;
  let vx = s.vx + (w * w * (tx - s.x) - 2 * w * s.vx) * dt;
  let vy = s.vy + (w * w * (ty - s.y) - 2 * w * s.vy) * dt;
  const sp = Math.hypot(vx, vy);
  if (sp > cap) {
    vx *= cap / sp;
    vy *= cap / sp;
  }
  return { x: s.x + vx * dt, y: s.y + vy * dt, vx, vy };
}
```

`src/features/journal/ink/glyphs.ts`:

```ts
import { NB } from "./motion";

export function toGlyphChars(text: string): string[] {
  return Array.from(text).map((ch) => (ch === " " ? NB : ch));
}

/** 공백은 앞 단어 끝에 붙여 단어 단위로 나눈다(줄바꿈이 단어 단위가 되도록). */
export function splitWords(text: string): string[][] {
  const words: string[][] = [];
  let cur: string[] = [];
  toGlyphChars(text).forEach((ch) => {
    cur.push(ch);
    if (ch === NB) {
      words.push(cur);
      cur = [];
    }
  });
  if (cur.length) words.push(cur);
  return words;
}

export type InputDiff = { keep: number; added: string[]; imeSwap: boolean };

export function diffInput(prev: string, next: string): InputDiff {
  const o = toGlyphChars(prev);
  const n = toGlyphChars(next);
  let k = 0;
  while (k < o.length && k < n.length && o[k] === n[k]) k++;
  return { keep: k, added: n.slice(k), imeSwap: o.length === n.length && k === n.length - 1 };
}

export function joinsPrevious(prevChar: string | undefined, ch: string): boolean {
  return !!prevChar && prevChar !== NB && ch !== NB;
}
```

- [ ] **Step 4: 통과 확인**

Run: `yarn -s test tests/journal && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/journal/ink tests/journal
git commit -m "feat: 반딧불 엔진 순수 계산(글자 시간, 스프링, 입력 비교)"
```

---

### Task 4: 하늘의 빛 저장소

**Files:**
- Create: `src/features/journal/sky/skyStore.ts`
- Test: `tests/journal/skyStore.test.ts`

**Interfaces:**
- Consumes: `createRng(seed: string): () => number`(`src/features/radio/rng.ts`), `KV`
- Produces:
  - `SKY_KEY = "sky2026"`
  - `type SkyPoint = { x: number; y: number }`, `type SkyMap = Record<string, SkyPoint>`
  - `skyPointFor(key: string, existing: SkyMap): SkyPoint`
  - `loadSky(s: KV): SkyMap`
  - `addLight(s: KV, key: string): { point: SkyPoint; isNew: boolean }`
  - `subscribeSky(fn: (bornKey: string | null) => void): () => void`
  - `notifySky(bornKey?: string | null): void`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/journal/skyStore.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { addLight, loadSky, notifySky, skyPointFor, subscribeSky } from "../../src/features/journal/sky/skyStore";
import type { KV } from "../../src/features/record/storage";

function memory(init: Record<string, string> = {}): KV {
  const data = { ...init };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
}

describe("skyStore", () => {
  it("같은 키와 같은 하늘이면 같은 위치", () => {
    expect(skyPointFor("answer1", {})).toEqual(skyPointFor("answer1", {}));
  });
  it("범위 안: x 0.12~0.88, y 0.06~0.20", () => {
    for (let i = 1; i <= 23; i++) {
      const p = skyPointFor(`answer${i}`, {});
      expect(p.x).toBeGreaterThanOrEqual(0.12);
      expect(p.x).toBeLessThanOrEqual(0.88);
      expect(p.y).toBeGreaterThanOrEqual(0.06);
      expect(p.y).toBeLessThanOrEqual(0.2);
    }
  });
  it("23개를 차례로 넣어도 가능한 한 겹치지 않는다", () => {
    const s = memory();
    for (let i = 1; i <= 23; i++) addLight(s, `answer${i}`);
    const pts = Object.values(loadSky(s));
    let close = 0;
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        if (Math.hypot(pts[i].x - pts[j].x, (pts[i].y - pts[j].y) * 2.16) < 0.06) close++;
    expect(pts.length).toBe(23);
    expect(close).toBeLessThanOrEqual(2);
  });
  it("addLight는 저장하고, 두 번째는 isNew=false로 같은 위치", () => {
    const s = memory();
    const a = addLight(s, "answer1");
    const b = addLight(s, "answer1");
    expect(a.isNew).toBe(true);
    expect(b).toEqual({ point: a.point, isNew: false });
    expect(Object.keys(loadSky(s))).toEqual(["answer1"]);
  });
  it("깨진 값은 빈 하늘", () => {
    expect(loadSky(memory({ sky2026: "{bad" }))).toEqual({});
    expect(loadSky(memory({ sky2026: "[1,2]" }))).toEqual({});
  });
  it("구독과 해제", () => {
    const fn = vi.fn();
    const off = subscribeSky(fn);
    notifySky("answer3");
    off();
    notifySky("answer4");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("answer3");
  });
});
```

- [ ] **Step 2: 실패 확인**

Run: `yarn -s test tests/journal/skyStore.test.ts`
Expected: FAIL(모듈 없음)

- [ ] **Step 3: 구현**

`src/features/journal/sky/skyStore.ts`:

```ts
import { createRng } from "../../radio/rng";
import type { KV } from "../../record/storage";

export const SKY_KEY = "sky2026";
export type SkyPoint = { x: number; y: number };
export type SkyMap = Record<string, SkyPoint>;

const ASPECT = 2.16; // 세로 화면(390x844)에서 y 비율을 x와 같은 길이로 맞추는 값
const MIN_DIST = 0.06;

const round = (p: SkyPoint): SkyPoint => ({ x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 });
const dist = (a: SkyPoint, b: SkyPoint) => Math.hypot(a.x - b.x, (a.y - b.y) * ASPECT);

export function skyPointFor(key: string, existing: SkyMap): SkyPoint {
  const rng = createRng(`sky:${key}`);
  const others = Object.keys(existing).filter((k) => k !== key).map((k) => existing[k]);
  let cand: SkyPoint = { x: 0.5, y: 0.12 };
  for (let i = 0; i < 40; i++) {
    cand = { x: 0.12 + rng() * 0.76, y: 0.06 + rng() * 0.14 };
    if (others.every((o) => dist(o, cand) >= MIN_DIST)) break;
  }
  return round(cand);
}

function isPoint(v: unknown): v is SkyPoint {
  return !!v && typeof (v as SkyPoint).x === "number" && typeof (v as SkyPoint).y === "number";
}

export function loadSky(s: KV): SkyMap {
  try {
    const v = JSON.parse(s.getItem(SKY_KEY) || "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: SkyMap = {};
    Object.keys(v).forEach((k) => {
      if (isPoint(v[k])) out[k] = { x: v[k].x, y: v[k].y };
    });
    return out;
  } catch {
    return {};
  }
}

export function addLight(s: KV, key: string): { point: SkyPoint; isNew: boolean } {
  const map = loadSky(s);
  if (map[key]) return { point: map[key], isNew: false };
  const point = skyPointFor(key, map);
  map[key] = point;
  s.setItem(SKY_KEY, JSON.stringify(map));
  return { point, isNew: true };
}

type Listener = (bornKey: string | null) => void;
const listeners: Listener[] = [];

export function subscribeSky(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

export function notifySky(bornKey: string | null = null): void {
  listeners.slice().forEach((fn) => fn(bornKey));
}
```

- [ ] **Step 4: 통과 확인**

Run: `yarn -s test tests/journal && npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/features/journal/sky/skyStore.ts tests/journal/skyStore.test.ts
git commit -m "feat: 하늘의 빛 위치 저장과 구독"
```

---

### Task 5: InkWriter 엔진, 훅, 측정 스크립트

**Files:**
- Create: `src/features/journal/ink/inkWriter.ts`, `src/features/journal/ink/hooks.ts`, `pages/preview/ink.tsx`, `scripts/chrome-path.mjs`, `scripts/measure-firefly.mjs`
- Modify: `package.json` (devDependency `playwright-core`)

**Interfaces:**
- Consumes: Task 3의 전부
- Produces:
  - `class InkWriter`
    - `constructor(root: HTMLElement, opts: { reducedMotion: boolean })`
    - `rel(el: Element): Rect`
    - `write(container: HTMLElement, text: string): Promise<void>`
    - `showStatic(container: HTMLElement, text: string): void`
    - `syncInput(display: HTMLElement, value: string): void`
    - `focus(display: HTMLElement): void`
    - `away(): void`
    - `clear(): void`
    - `destroy(): void`
  - `useInkWriter(rootRef: React.RefObject<HTMLElement>, reduced: boolean): InkWriter | null`
  - `useReducedMotion(): boolean`

- [ ] **Step 1: 엔진 작성**

`src/features/journal/ink/inkWriter.ts`:

```ts
import { diffInput, joinsPrevious, splitWords } from "./glyphs";
import { glyphDuration, NB, Rect, revealPercent, springParams, strokeCount, strokeTarget, travelTime, WriteSpeed } from "./motion";
import { SpringState, stepSpring } from "./spring";

type Job = {
  g: HTMLElement; speed: WriteSpeed; from: number | null; onDone?: () => void;
  r?: Rect; t0?: number; dur?: number; pre?: number; strokes?: number; ph?: number;
};
type Spark = { el: HTMLElement; life: number; x: number; y: number; vx: number; vy: number };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function makeGlyph(ch: string): HTMLElement {
  const g = document.createElement("span");
  g.className = "j-g";
  g.textContent = ch;
  return g;
}

function buildGlyphs(container: HTMLElement, text: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  splitWords(text).forEach((word) => {
    const w = document.createElement("span");
    w.className = "j-w";
    word.forEach((ch) => {
      const g = makeGlyph(ch);
      w.appendChild(g);
      out.push(g);
    });
    container.appendChild(w);
  });
  return out;
}

export class InkWriter {
  private root: HTMLElement;
  private reduced: boolean;
  private ff: HTMLElement;
  private trail: HTMLElement[] = [];
  private sparks: Spark[] = [];
  private s: SpringState = { x: 0, y: 0, vx: 0, vy: 0 };
  private lift = 22;
  private vis = 0;
  private tx = 0;
  private ty = 0;
  private tl = 22;
  private tvis = 0;
  private hist: [number, number][] = [];
  private jobs: Job[] = [];
  private job: Job | null = null;
  private mode: "away" | "caret" | "script" = "away";
  private display: HTMLElement | null = null;
  private prev = new WeakMap<HTMLElement, string>();
  private raf = 0;
  private last = 0;
  private onVisibility = () => (document.hidden ? this.stop() : this.start());

  constructor(root: HTMLElement, opts: { reducedMotion: boolean }) {
    this.root = root;
    this.reduced = opts.reducedMotion;
    this.ff = document.createElement("i");
    this.ff.className = "j-ff";
    root.appendChild(this.ff);
    for (let i = 0; i < 10; i++) {
      const d = document.createElement("i");
      d.className = "j-dot";
      root.appendChild(d);
      this.trail.push(d);
    }
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("i");
      d.className = "j-dot";
      root.appendChild(d);
      this.sparks.push({ el: d, life: 0, x: 0, y: 0, vx: 0, vy: 0 });
    }
    document.addEventListener("visibilitychange", this.onVisibility);
    if (!this.reduced) this.start();
  }

  rel(el: Element): Rect {
    const pr = this.root.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { l: r.left - pr.left, t: r.top - pr.top, w: r.width, h: r.height };
  }

  /** 질문·반응 문구를 반딧불이 쓴다. 다 쓰면 resolve. */
  write(container: HTMLElement, text: string): Promise<void> {
    const glyphs = buildGlyphs(container, text);
    if (!glyphs.length) return Promise.resolve();
    if (this.reduced) {
      glyphs.forEach((g) => g.classList.add("j-done", "j-dry", "j-fade"));
      return wait(300);
    }
    if (this.vis < 0.05) {
      const r = this.rel(glyphs[0]);
      this.s = { x: r.l + 80, y: r.t - 30, vx: 0, vy: 0 };
      this.lift = 26;
    }
    this.mode = "script";
    return new Promise((resolve) => {
      glyphs.forEach((g, i) =>
        this.jobs.push({ g, speed: "script", from: null, onDone: i === glyphs.length - 1 ? () => resolve() : undefined })
      );
    });
  }

  /** 이미 쓴 답을 애니메이션 없이 보여 준다(다시 열었을 때). */
  showStatic(container: HTMLElement, text: string): void {
    container.innerHTML = "";
    buildGlyphs(container, text).forEach((g) => g.classList.add("j-done", "j-dry"));
    this.prev.set(container, text);
  }

  /** 입력값이 바뀔 때 호출. 달라진 글자부터 다시 만들고 반딧불이 쓴다. */
  syncInput(display: HTMLElement, value: string): void {
    const prev = this.prev.get(display) || "";
    const { keep, added, imeSwap } = diffInput(prev, value);
    const glyphs = Array.from(display.querySelectorAll<HTMLElement>(".j-g"));
    glyphs.slice(keep).forEach((g) => {
      this.jobs = this.jobs.filter((j) => j.g !== g);
      if (this.job && this.job.g === g) this.job = null;
      g.remove();
    });
    display.querySelectorAll(".j-w").forEach((w) => {
      if (!w.children.length) w.remove();
    });
    this.prev.set(display, value);
    added.forEach((ch, idx) => {
      const all = display.querySelectorAll<HTMLElement>(".j-g");
      const lastG = all[all.length - 1];
      const g = makeGlyph(ch);
      if (lastG && joinsPrevious(lastG.textContent || undefined, ch)) lastG.parentElement!.appendChild(g);
      else {
        const w = document.createElement("span");
        w.className = "j-w";
        w.appendChild(g);
        display.appendChild(w);
      }
      if (this.reduced) g.classList.add("j-done", "j-dry", "j-fade");
      else this.jobs.push({ g, speed: "typing", from: imeSwap && idx === 0 ? 35 : null });
    });
    this.display = display;
    this.mode = "caret";
  }

  focus(display: HTMLElement): void {
    this.display = display;
    this.mode = "caret";
    if (this.vis < 0.05 && !this.reduced) {
      const c = this.caretPoint();
      if (c) this.s = { x: c.x + 40, y: c.y - 24, vx: 0, vy: 0 };
      this.lift = 22;
    }
  }

  away(): void {
    this.mode = "away";
  }

  clear(): void {
    this.jobs = [];
    this.job = null;
  }

  destroy(): void {
    this.stop();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.ff.remove();
    this.trail.forEach((t) => t.remove());
    this.sparks.forEach((s) => s.el.remove());
  }

  private start() {
    if (this.raf || this.reduced) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private caretPoint(): { x: number; y: number } | null {
    if (!this.display) return null;
    const gs = this.display.querySelectorAll(".j-g");
    if (!gs.length) {
      const a = this.rel(this.display);
      return { x: a.l + 6, y: a.t + 18 };
    }
    const r = this.rel(gs[gs.length - 1]);
    return { x: r.l + r.w + 2, y: r.t + r.h * 0.62 };
  }

  private startJob(now: number) {
    const job = this.jobs.shift();
    this.job = job || null;
    if (!job) return;
    job.r = this.rel(job.g);
    job.t0 = now;
    const ch = job.g.textContent || "";
    job.dur = glyphDuration(ch, job.speed);
    job.strokes = strokeCount(ch);
    job.ph = Math.random() * 6;
    const gap = Math.hypot(this.s.x - job.r.l, this.s.y - (job.r.t + job.r.h * 0.62));
    job.pre = travelTime(gap, job.speed);
    if (ch !== NB) {
      job.g.classList.add("j-active");
      job.g.style.setProperty("--p", String(job.from != null ? job.from : -10));
    }
  }

  private finish(g: HTMLElement) {
    g.classList.remove("j-active");
    g.classList.add("j-done");
    g.style.removeProperty("--p");
    setTimeout(() => g.classList.add("j-dry"), 260);
  }

  private tick = (now: number) => {
    const dt = Math.min(50, now - this.last);
    this.last = now;
    if (!this.job && this.jobs.length) this.startJob(now);
    const job = this.job;
    let touching = false;
    if (job) {
      const r = job.r!;
      const el = now - job.t0!;
      const ch = job.g.textContent || "";
      if (el < job.pre!) {
        this.tx = r.l;
        this.ty = r.t + r.h * 0.62;
        this.tl = Math.max(6, this.tl);
      } else {
        touching = true;
        const u = Math.min(1, (el - job.pre!) / job.dur!);
        if (ch === NB) {
          this.tx = r.l + r.w * u;
          this.ty = r.t + r.h * 0.62;
          this.tl = 6;
        } else {
          const t = strokeTarget(r, u, job.strokes!, job.ph!);
          this.tx = t.x;
          this.ty = t.y;
          this.tl = t.lift;
          job.g.style.setProperty("--p", revealPercent(this.s.x, r, u).toFixed(1));
        }
        if (u >= 1) {
          if (ch !== NB) this.finish(job.g);
          else job.g.classList.add("j-done");
          this.job = null;
          if (job.onDone) job.onDone();
        }
      }
      this.tvis = 1;
    } else if (this.mode === "caret") {
      const c = this.caretPoint();
      if (c) {
        this.tx = c.x;
        this.ty = c.y;
      }
      this.tl = 9 + Math.sin(now / 520) * 2.2;
      this.tvis = 1;
    } else {
      this.tl = 26;
      this.tvis = 0;
    }
    const speed: WriteSpeed = job ? job.speed : "typing";
    const { w, cap } = springParams(speed, touching);
    this.s = stepSpring(this.s, this.tx, this.ty, w, cap, dt);
    const dts = dt / 1000;
    this.lift += (this.tl - this.lift) * (1 - Math.exp(-dts * 12));
    this.vis += (this.tvis - this.vis) * (1 - Math.exp(-dts * 7));
    this.render(now, dt, touching);
    this.raf = requestAnimationFrame(this.tick);
  };

  private render(now: number, dt: number, touching: boolean) {
    const x = this.s.x;
    const y = this.s.y - this.lift * 1.1;
    this.ff.style.opacity = this.vis.toFixed(3);
    this.ff.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(1 + Math.sin(now / 180) * 0.12).toFixed(3)})`;
    this.hist.unshift([x, y]);
    if (this.hist.length > 40) this.hist.pop();
    this.trail.forEach((t, i) => {
      const h = this.hist[Math.min(this.hist.length - 1, (i + 1) * 2)];
      t.style.opacity = (this.vis * (1 - i / 10) * 0.55).toFixed(3);
      t.style.transform = `translate3d(${h[0].toFixed(1)}px,${h[1].toFixed(1)}px,0) scale(${(1 - i * 0.07).toFixed(2)})`;
    });
    if (touching && this.lift < 2 && Math.random() < dt / 90) {
      const sp = this.sparks.find((s) => s.life <= 0);
      if (sp) Object.assign(sp, { life: 1, x, y, vx: (Math.random() - 0.5) * 0.04, vy: -0.02 - Math.random() * 0.03 });
    }
    this.sparks.forEach((s) => {
      if (s.life <= 0) {
        s.el.style.opacity = "0";
        return;
      }
      s.life -= dt / 700;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.el.style.opacity = Math.max(0, s.life * 0.9).toFixed(3);
      s.el.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) scale(${(0.5 + s.life * 0.6).toFixed(2)})`;
    });
  }
}
```

- [ ] **Step 2: 훅 작성**

`src/features/journal/ink/hooks.ts`:

```ts
import { RefObject, useEffect, useState } from "react";
import { InkWriter } from "./inkWriter";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(m.matches);
    update();
    if (m.addEventListener) m.addEventListener("change", update);
    return () => {
      if (m.removeEventListener) m.removeEventListener("change", update);
    };
  }, []);
  return reduced;
}

export function useInkWriter(rootRef: RefObject<HTMLElement>, reduced: boolean): InkWriter | null {
  const [writer, setWriter] = useState<InkWriter | null>(null);
  useEffect(() => {
    if (!rootRef.current) return;
    const w = new InkWriter(rootRef.current, { reducedMotion: reduced });
    setWriter(w);
    return () => {
      w.destroy();
      setWriter(null);
    };
  }, [rootRef, reduced]);
  return writer;
}
```

- [ ] **Step 3: 개발용 미리보기 페이지**

`pages/preview/ink.tsx`:

```tsx
import { GetServerSideProps } from "next";
import { useEffect, useRef, useState } from "react";
import { useInkWriter, useReducedMotion } from "../../src/features/journal/ink/hooks";

export const getServerSideProps: GetServerSideProps = async () =>
  process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };

export default function InkPreview() {
  const rootRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const aRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [value, setValue] = useState("");
  useEffect(() => {
    if (writer && qRef.current) writer.write(qRef.current, "2026년을 한 마디로 말하면?").then(() => writer.away());
  }, [writer]);
  return (
    <div ref={rootRef} style={{ position: "relative", height: "100dvh", background: "#e9d6ae", padding: 40, fontSize: 16, color: "#2b1d0f" }}>
      <div ref={qRef} className="j-ink-q" data-testid="q" style={{ fontFamily: "'Nanum Myeongjo', serif", fontWeight: 700, fontSize: 21, lineHeight: 1.55, wordBreak: "keep-all" }} />
      <div style={{ position: "relative", marginTop: 24, minHeight: 60, borderBottom: "1px solid #6b4a24" }}>
        <div ref={aRef} className="j-ink-a" style={{ lineHeight: 1.75, wordBreak: "keep-all" }} />
        <textarea
          aria-label="답"
          value={value}
          onFocus={() => aRef.current && writer && writer.focus(aRef.current)}
          onBlur={() => writer && writer.away()}
          onChange={(e) => {
            setValue(e.target.value);
            if (writer && aRef.current) writer.syncInput(aRef.current, e.target.value);
          }}
          style={{ position: "absolute", inset: 0, width: "100%", background: "transparent", color: "transparent", WebkitTextFillColor: "transparent", caretColor: "#2b1d0f", border: 0, outline: 0, resize: "none", font: "inherit", lineHeight: 1.75 }}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 측정 스크립트**

```bash
yarn add -D playwright-core@1.57.0
```

`scripts/chrome-path.mjs`(두 브라우저 스크립트가 같이 쓴다):

```js
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";

export function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = join(os.homedir(), "Library/Caches/ms-playwright");
  const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith("chromium-")).sort().reverse() : [];
  for (const d of dirs) {
    const p = join(base, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (existsSync(p)) return p;
  }
  throw new Error("Chrome을 찾지 못했어요. CHROME_PATH 환경 변수로 경로를 알려 주세요.");
}
```

`scripts/measure-firefly.mjs`:

```js
// 사용: yarn dev 실행 중에 `node scripts/measure-firefly.mjs http://localhost:3000/preview/ink`
// 실제 버벅임만 본다: 느린 프레임(>25ms) 2% 이하, 프레임 간 최대 이동 16px 이하, 덜컥임(2차 차분) 상위 5% 8 이하.
// 반딧불이 획을 긋듯 오르내리는 움직임은 의도한 것이라 덜컥임 기준은 확정 시안 v8(약 6)보다 나빠지지 않는지만 본다.
import { chromium } from "playwright-core";
import { chromePath } from "./chrome-path.mjs";

const url = process.argv[2] || "http://localhost:3000/preview/ink";
const browser = await chromium.launch({ executablePath: chromePath() });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(url, { waitUntil: "networkidle" });
const samples = await page.evaluate(
  () =>
    new Promise((res) => {
      const el = document.querySelector(".j-ff");
      const out = [];
      let t0 = 0;
      let last = performance.now();
      const waitStart = performance.now();
      (function f(now) {
        const op = +getComputedStyle(el).opacity;
        if (!t0 && op > 0.05) t0 = now; // 반딧불이 처음 나타난 순간부터 잰다
        if (t0) {
          const m = new DOMMatrix(getComputedStyle(el).transform);
          out.push([now - last, m.m41, m.m42, op]);
        }
        last = now;
        if ((t0 && now - t0 < 4000) || (!t0 && now - waitStart < 8000)) requestAnimationFrame(f);
        else res(out);
      })(last);
    })
);
let slow = 0;
let maxStep = 0;
const jerks = [];
for (let i = 1; i < samples.length; i++) {
  if (samples[i][0] > 25) slow++;
  if (samples[i][3] >= 0.5 && samples[i - 1][3] >= 0.5) maxStep = Math.max(maxStep, Math.hypot(samples[i][1] - samples[i - 1][1], samples[i][2] - samples[i - 1][2]));
  if (i >= 2 && samples[i][3] >= 0.5 && samples[i - 2][3] >= 0.5) {
    const ax = samples[i][1] - 2 * samples[i - 1][1] + samples[i - 2][1];
    const ay = samples[i][2] - 2 * samples[i - 1][2] + samples[i - 2][2];
    jerks.push(Math.hypot(ax, ay));
  }
}
jerks.sort((a, b) => a - b);
const p95 = jerks[Math.floor(jerks.length * 0.95)] || 0;
const slowRatio = samples.length ? slow / samples.length : 1;
console.log(`frames=${samples.length} slow=${(slowRatio * 100).toFixed(1)}% maxStep=${maxStep.toFixed(1)}px jerk_p95=${p95.toFixed(2)} visible=${jerks.length}`);
await browser.close();
const pass = jerks.length > 30 && slowRatio <= 0.02 && maxStep <= 16 && p95 <= 8;
process.exit(pass ? 0 : 1);
```

- [ ] **Step 5: 확인**

Run: `npx tsc --noEmit && yarn -s test`
Expected: 오류 없음, 모든 테스트 PASS

Run: `yarn dev`를 띄운 다른 터미널에서 `node scripts/measure-firefly.mjs http://localhost:3000/preview/ink`
Expected: 종료 코드 0(느린 프레임 2% 이하, 최대 이동 16px 이하, `jerk_p95` 8 이하). 화면에서는 반딧불이 질문을 금빛으로 쓰고 잉크가 남색으로 마른다. 답 칸에 한글을 입력하면 반딧불이 따라 쓴다.

- [ ] **Step 6: Commit**

```bash
git add src/features/journal/ink pages/preview/ink.tsx scripts/chrome-path.mjs scripts/measure-firefly.mjs package.json yarn.lock
git commit -m "feat: 반딧불 글쓰기 엔진(InkWriter)과 부드러움 측정 스크립트"
```

---

### Task 6: 증발·비행 연출과 화면 틀(배경, 하늘, 표지, 입력칸)

**Files:**
- Create: `src/features/journal/sky/evaporate.ts`, `src/features/journal/components/journal.module.css`, `src/features/journal/components/JournalFrame.tsx`, `src/features/journal/components/ChapterCover.tsx`, `src/features/journal/components/InkField.tsx`

**Interfaces:**
- Consumes: `InkWriter`, `Rect`, `loadSky`, `subscribeSky`, `SkyMap`, `ChapterInfo`
- Produces:
  - `evaporate(glyphs: HTMLElement[], rel: (el: Element) => Rect, root: HTMLElement, reduced: boolean): void`
  - `flyToSky(root: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }, reduced: boolean): Promise<void>`
  - `useSky(): { map: SkyMap; bornKey: string | null }`
  - `<JournalFrame image lit topbar? rootRef children />`. `topbar`는 `{ position?: string } | null`이고, null이면 위쪽 막대를 숨긴다.
  - `<ChapterCover info onDone />`
  - `<InkField writer value onChange ariaLabel placeholder? className? onEnter? fieldRef? />`
    - `fieldRef`: `React.MutableRefObject<InkFieldHandle | null>`
    - `type InkFieldHandle = { display: HTMLDivElement | null; input: HTMLTextAreaElement | null }`
  - CSS 모듈 클래스: `styles.root`, `styles.sheet`, `styles.sheetIn`, `styles.sheetOut`, `styles.label`, `styles.question`, `styles.answer`, `styles.actions`, `styles.skip`, `styles.leave`, `styles.reaction`, `styles.listRow`, `styles.rank`, `styles.center`, `styles.title`, `styles.kicker`, `styles.sub`, `styles.sign`, `styles.pill`, `styles.pillOn`, `styles.ghost`, `styles.note`, `styles.tocRow`, `styles.tocNow`, `styles.dots`

- [ ] **Step 1: 증발과 비행**

`src/features/journal/sky/evaporate.ts`:

```ts
import type { Rect } from "../ink/motion";

function mote(root: HTMLElement, x: number, y: number) {
  const m = document.createElement("i");
  m.className = "j-dot";
  root.appendChild(m);
  const dx = (Math.random() - 0.5) * 16;
  const dy = -(28 + Math.random() * 34);
  const anim = m.animate(
    [
      { transform: `translate3d(${x}px,${y}px,0) scale(.6)`, opacity: 0 },
      { opacity: 0.75, offset: 0.25 },
      { transform: `translate3d(${x + dx}px,${y + dy}px,0) scale(.3)`, opacity: 0 },
    ],
    { duration: 1400 + Math.random() * 900, easing: "ease-out" }
  );
  anim.onfinish = () => m.remove();
}

/** 남긴 답 글자를 제자리에서 피어오르며 증발시킨다(시안 v8). */
export function evaporate(glyphs: HTMLElement[], rel: (el: Element) => Rect, root: HTMLElement, reduced: boolean): void {
  glyphs.forEach((g) => {
    if (reduced) {
      g.style.transition = "opacity .4s";
      requestAnimationFrame(() => (g.style.opacity = "0"));
      return;
    }
    const r = rel(g);
    const dl = Math.random() * 500;
    const dx = (Math.random() - 0.5) * 8;
    const dy = -(14 + Math.random() * 16);
    g.style.transition = `transform 2s cubic-bezier(.25,.6,.3,1) ${dl}ms, opacity 1.6s ease-in ${dl + 200}ms, filter 1.6s ease-in ${dl}ms, color .9s ${dl}ms, text-shadow .9s ${dl}ms`;
    g.style.color = "#b8862a";
    g.style.textShadow = "0 0 8px rgba(255,205,110,.8)";
    requestAnimationFrame(() => {
      g.style.transform = `translate(${dx}px,${dy}px)`;
      g.style.opacity = "0";
      g.style.filter = "blur(3px)";
    });
    if (Math.random() < 0.45) setTimeout(() => mote(root, r.l + r.w / 2, r.t + r.h * 0.4), dl + 250);
  });
}

/** 반딧불이 서서히 생겨 살랑이며 하늘 자리까지 올라간다(시안 v8). */
export function flyToSky(root: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }, reduced: boolean): Promise<void> {
  if (reduced) return Promise.resolve();
  const orb = document.createElement("i");
  orb.className = "j-orb";
  root.appendChild(orb);
  const ph = Math.random() * 6;
  const t0 = performance.now();
  const D = 2800;
  return new Promise((resolve) => {
    const f = (now: number) => {
      const el = now - t0;
      const fin = Math.min(1, el / 600);
      const t = Math.max(0, Math.min(1, (el - 350) / D));
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = from.x + (to.x - from.x) * e + Math.sin(t * Math.PI * 2.4 + ph) * 16 * (1 - t * 0.6);
      const y = from.y + (to.y - from.y) * e + Math.cos(t * Math.PI * 3.1 + ph) * 5;
      const flicker = 0.85 + 0.15 * Math.sin(now / 140 + ph);
      orb.style.opacity = (fin * flicker).toFixed(3);
      orb.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${((0.35 + 0.65 * fin) * (1 - 0.25 * t)).toFixed(3)})`;
      if (t < 1) requestAnimationFrame(f);
      else {
        orb.animate([{ opacity: orb.style.opacity }, { opacity: 0 }], { duration: 400 }).onfinish = () => orb.remove();
        resolve();
      }
    };
    requestAnimationFrame(f);
  });
}
```

- [ ] **Step 2: CSS 모듈**

`src/features/journal/components/journal.module.css`:

```css
.root { position: relative; width: 100%; height: 100vh; height: 100dvh; overflow: hidden; background: #070605; color: #2a1c0e; font-family: "Gowun Batang", serif; font-size: 16px; line-height: 1.6; -webkit-tap-highlight-color: transparent; }
.bg { position: absolute; inset: 0; background-size: cover; background-position: center; filter: brightness(0.32) saturate(0.85); transition: filter 1.4s ease, transform 6s ease; }
.bgLit { filter: brightness(0.95) saturate(1); transform: scale(1.04); }
.vig { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 40%, transparent 25%, rgba(0, 0, 0, 0.88) 100%); pointer-events: none; }
.sky { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
.topbar { position: absolute; top: calc(env(safe-area-inset-top) + 8px); left: 16px; right: 16px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; letter-spacing: 0.1em; color: rgba(243, 230, 200, 0.8); z-index: 11; }
.topbar a { min-height: 44px; display: flex; align-items: center; padding: 0 6px; }

.sheet { position: absolute; left: 10px; right: 10px; top: calc(env(safe-area-inset-top) + 64px); bottom: calc(env(safe-area-inset-bottom) + 48px); max-width: 520px; margin: 0 auto; padding: 40px 32px; overflow-y: auto;
  background: url("/img/journal/parchment-720.webp") center / 100% 100% no-repeat; filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.75)); z-index: 10;
  transition: transform 0.75s cubic-bezier(0.55, 0, 0.25, 1), opacity 0.75s; transform: translate3d(0, 24px, 0) rotate(0.6deg); opacity: 0; }
@media (min-width: 600px) { .sheet { background-image: url("/img/journal/parchment.webp"); } }
.sheetIn { transform: none; opacity: 1; }
.sheetOut { transform: translate3d(-120%, -10px, 0) rotate(-9deg); opacity: 0; }
.label { font-size: 11px; letter-spacing: 0.18em; color: #7a5a32; text-align: center; }
.question { font-family: "Nanum Myeongjo", serif; font-weight: 700; font-size: 21px; line-height: 1.55; word-break: keep-all; min-height: 66px; margin-top: 16px; }
.answer { position: relative; margin-top: 18px; min-height: 64px; line-height: 1.75; border-bottom: 1px solid rgba(70, 45, 20, 0.45); padding: 4px 2px; }
.display { word-break: keep-all; min-height: 28px; }
.input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 4px 2px; border: 0; outline: 0; background: transparent; color: transparent; -webkit-text-fill-color: transparent; caret-color: #2b1d0f; font: inherit; line-height: inherit; resize: none; word-break: keep-all; overflow: hidden; }
.ph { position: absolute; left: 2px; top: 4px; color: rgba(60, 40, 20, 0.38); pointer-events: none; }
.listRow { display: flex; align-items: flex-start; gap: 10px; }
.listRow .answer { flex: 1; margin-top: 10px; min-height: 36px; }
.rank { font-size: 12px; color: #8a6a3c; min-width: 30px; padding-top: 16px; }
.actions { display: flex; justify-content: space-between; align-items: center; margin-top: 16px; font-size: 13px; color: #6b4a24; }
.skip { background: none; border: 0; color: inherit; font: inherit; min-height: 44px; padding: 0 4px; }
.leave { background: #2a1c0e; color: #f3e6c8; border: 0; border-radius: 999px; padding: 10px 20px; font: inherit; font-size: 14px; min-height: 44px; }
.leave:disabled { opacity: 0.35; }
.reaction { margin-top: 22px; min-height: 28px; font-size: 15px; text-align: center; }

.cover { position: absolute; left: 0; right: 0; bottom: calc(env(safe-area-inset-bottom) + 90px); text-align: center; z-index: 12; opacity: 0; transform: translateY(10px); transition: opacity 1s, transform 1.2s; pointer-events: none; }
.coverOn { opacity: 1; transform: none; }
.coverNo { font-size: 12px; letter-spacing: 0.4em; color: rgba(255, 240, 210, 0.85); text-shadow: 0 1px 8px rgba(0, 0, 0, 0.8); }
.coverTitle { font-family: "Nanum Myeongjo", serif; font-weight: 800; font-size: 34px; color: #fff3da; margin-top: 8px; text-shadow: 0 2px 18px rgba(0, 0, 0, 0.85); }
.coverTap { font-size: 11px; color: rgba(255, 240, 210, 0.65); margin-top: 16px; }
.tapLayer { position: absolute; inset: 0; z-index: 13; background: transparent; border: 0; width: 100%; }

.center { position: absolute; left: 0; right: 0; top: 18vh; padding: 0 28px; text-align: center; z-index: 10; color: #f3e6c8; }
.kicker { font-size: 11px; letter-spacing: 0.32em; color: rgba(243, 230, 200, 0.6); }
.title { font-family: "Nanum Myeongjo", serif; font-weight: 800; font-size: 40px; line-height: 1.3; margin-top: 14px; letter-spacing: 0.04em; }
.sub { font-size: 13px; color: rgba(243, 230, 200, 0.75); margin-top: 16px; }
.sign { display: block; margin: 22px auto 0; width: 78%; border: 0; border-bottom: 1px solid rgba(243, 230, 200, 0.5); background: transparent; color: #f3e6c8; text-align: center; padding: 8px; font: inherit; font-size: 18px; outline: 0; }
.note { font-size: 12px; color: rgba(243, 230, 200, 0.6); margin-top: 8px; }
.pill { margin: 0 6px; background: transparent; border: 1px solid rgba(243, 230, 200, 0.55); color: #f3e6c8; border-radius: 999px; padding: 9px 18px; font: inherit; font-size: 14px; min-height: 44px; }
.pillOn { background: #f3e6c8; color: #2a1c0e; }
.ghost { background: none; border: 0; color: rgba(243, 230, 200, 0.75); font: inherit; font-size: 12px; text-decoration: underline; min-height: 44px; }

.tocRow { display: flex; justify-content: space-between; align-items: baseline; padding: 12px 0; border-bottom: 1px dashed rgba(90, 60, 25, 0.35); font-size: 14px; min-height: 44px; }
.tocRow b { font-family: "Nanum Myeongjo", serif; font-weight: 700; font-size: 15px; }
.tocNow b { color: #1c2440; }
.tocNow b::before { content: ""; display: inline-block; width: 6px; height: 6px; margin-right: 8px; vertical-align: middle; border-radius: 50%; background: #fff0b8; box-shadow: 0 0 8px 3px rgba(255, 214, 110, 0.6); }
.dots { font-size: 11px; letter-spacing: 2px; color: #c79a2a; white-space: nowrap; }
```

- [ ] **Step 3: 화면 틀과 하늘**

`src/features/journal/components/JournalFrame.tsx`:

```tsx
import Link from "next/link";
import { ReactNode, RefObject, useEffect, useState } from "react";
import { loadSky, SkyMap, subscribeSky } from "../sky/skyStore";
import styles from "./journal.module.css";

function hashDelay(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return `${-(Math.abs(h) % 3000)}ms`;
}

export function useSky(): { map: SkyMap; bornKey: string | null } {
  const [state, setState] = useState<{ map: SkyMap; bornKey: string | null }>({ map: {}, bornKey: null });
  useEffect(() => {
    setState({ map: loadSky(window.localStorage), bornKey: null });
    return subscribeSky((bornKey) => setState({ map: loadSky(window.localStorage), bornKey }));
  }, []);
  return state;
}

type Props = {
  image: string;
  lit?: boolean;
  topbar?: { position?: string } | null;
  rootRef?: RefObject<HTMLDivElement>;
  children?: ReactNode;
};

export default function JournalFrame({ image, lit, topbar, rootRef, children }: Props) {
  const { map, bornKey } = useSky();
  const keys = Object.keys(map);
  return (
    <div ref={rootRef} className={styles.root}>
      <div className={`${styles.bg} ${lit ? styles.bgLit : ""}`} style={{ backgroundImage: `url(${image})` }} />
      <div className={styles.vig} />
      <div className={styles.sky} aria-hidden>
        {keys.map((k) => (
          <i
            key={k}
            className={`j-star${k === bornKey ? " j-born" : ""}`}
            style={{ left: `${map[k].x * 100}%`, top: `${map[k].y * 100}%`, animationDelay: k === bornKey ? undefined : hashDelay(k) }}
          />
        ))}
      </div>
      {topbar && (
        <div className={styles.topbar}>
          <Link href="/river/contents">← 목차</Link>
          <span>{topbar.position || ""}</span>
          <span aria-label={`모은 빛 ${keys.length}개`}>✦ 빛 {keys.length}</span>
        </div>
      )}
      {children}
    </div>
  );
}
```

- [ ] **Step 4: 장 표지**

`src/features/journal/components/ChapterCover.tsx`:

```tsx
import { useEffect, useState } from "react";
import type { ChapterInfo } from "../questions";
import { chapterLabel } from "../questions";
import styles from "./journal.module.css";

type Props = { info: ChapterInfo; onDone: () => void };

export default function ChapterCover({ info, onDone }: Props) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setOn(true), 500);
    const b = setTimeout(onDone, 3600);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [onDone]);
  return (
    <>
      <div className={`${styles.cover} ${on ? styles.coverOn : ""}`}>
        <div className={styles.coverNo}>{info.english}</div>
        <div className={styles.coverTitle}>{chapterLabel(info)}</div>
        <div className={styles.coverTap}>화면을 눌러 시작하기</div>
      </div>
      <button type="button" className={styles.tapLayer} aria-label="화면을 눌러 시작하기" onClick={onDone} />
    </>
  );
}
```

- [ ] **Step 5: 반딧불 입력칸**

`src/features/journal/components/InkField.tsx`:

```tsx
import { MutableRefObject, useEffect, useRef } from "react";
import type { InkWriter } from "../ink/inkWriter";
import styles from "./journal.module.css";

export type InkFieldHandle = { display: HTMLDivElement | null; input: HTMLTextAreaElement | null };

type Props = {
  writer: InkWriter | null;
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
  onEnter?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  fieldRef?: MutableRefObject<InkFieldHandle | null>;
};

export default function InkField({ writer, value, onChange, ariaLabel, placeholder, className, onEnter, onFocus, onBlur, fieldRef }: Props) {
  const displayRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const shown = useRef(false);

  useEffect(() => {
    if (fieldRef) fieldRef.current = { display: displayRef.current, input: inputRef.current };
  });

  /* 처음 열 때 이미 있던 답은 애니메이션 없이 보여 준다 */
  useEffect(() => {
    if (!writer || shown.current || !displayRef.current) return;
    shown.current = true;
    writer.showStatic(displayRef.current, value);
    // value는 처음 한 번만 반영한다(이후는 syncInput)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writer]);

  return (
    <div className={`${styles.answer} ${className || ""}`} onClick={() => inputRef.current && inputRef.current.focus()}>
      <div ref={displayRef} className={`${styles.display} j-ink-a`} aria-hidden />
      {!value && <span className={styles.ph}>{placeholder || "여기를 눌러 적어 주세요"}</span>}
      <textarea
        ref={inputRef}
        className={styles.input}
        aria-label={ariaLabel}
        value={value}
        rows={1}
        enterKeyHint="done"
        autoComplete="off"
        spellCheck={false}
        onFocus={() => {
          if (writer && displayRef.current) writer.focus(displayRef.current);
          if (onFocus) onFocus();
        }}
        onBlur={() => {
          if (writer) writer.away();
          if (onBlur) onBlur();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (onEnter) onEnter();
          }
        }}
        onChange={(e) => {
          const v = e.target.value.replace(/\n/g, " ");
          onChange(v);
          if (writer && displayRef.current) writer.syncInput(displayRef.current, v);
        }}
      />
    </div>
  );
}
```

- [ ] **Step 6: 확인**

Run: `npx tsc --noEmit && yarn -s test`
Expected: 오류 없음, PASS. 이 컴포넌트들은 Task 7에서 화면으로 확인한다.

- [ ] **Step 7: Commit**

```bash
git add src/features/journal/sky/evaporate.ts src/features/journal/components
git commit -m "feat: 답 증발·반딧불 비행, 일기장 화면 틀·장 표지·반딧불 입력칸"
```

---

### Task 7: 질문 한 장과 1~5장 화면

**Files:**
- Create: `src/features/journal/components/QuestionSheet.tsx`, `src/features/journal/ChapterPage.tsx`, `scripts/e2e-journal.mjs`
- Modify: `pages/river/1/index.tsx` ~ `pages/river/5/index.tsx` (전체 교체)

**Interfaces:**
- Consumes: Task 2·4·5·6의 전부
- Produces:
  - `<QuestionSheet question label writer reduced rootRef onDone />`: 다 끝나면(양피지가 넘어간 뒤) `onDone()`을 호출한다.
  - `<ChapterPage chapter />`
  - 질문 문장을 다 쓰면 양피지 요소에 `data-question-ready="true"`가 붙는다.

- [ ] **Step 1: QuestionSheet 작성**

`src/features/journal/components/QuestionSheet.tsx`:

```tsx
import { RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { InkWriter } from "../ink/inkWriter";
import { markPassed, readAnswer, saveAnswer } from "../progress";
import type { Question } from "../questions";
import { evaporate, flyToSky } from "../sky/evaporate";
import { addLight, notifySky } from "../sky/skyStore";
import InkField, { InkFieldHandle } from "./InkField";
import styles from "./journal.module.css";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Props = {
  question: Question;
  label: string;
  writer: InkWriter;
  reduced: boolean;
  rootRef: RefObject<HTMLDivElement>;
  onDone: () => void;
};

export default function QuestionSheet({ question, label, writer, reduced, rootRef, onDone }: Props) {
  const initial = typeof window === "undefined" ? "" : readAnswer(window.localStorage, question);
  const [values, setValues] = useState<string[]>(Array.isArray(initial) ? initial : [initial]);
  const [state, setState] = useState<"enter" | "in" | "out">("enter");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shift, setShift] = useState(0);
  const qRef = useRef<HTMLDivElement>(null);
  const reactRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const fields = useRef<Array<{ current: InkFieldHandle | null }>>(values.map(() => ({ current: null })));
  const isList = question.kind.type === "list";
  const hasValue = values.some((v) => v.trim() !== "");

  /* 등장 → 반딧불이 질문을 쓴다 */
  useEffect(() => {
    let alive = true;
    (async () => {
      await wait(30);
      if (!alive) return;
      setState("in");
      await wait(reduced ? 200 : 650);
      if (!alive || !qRef.current) return;
      await writer.write(qRef.current, question.prompt);
      if (!alive) return;
      writer.away();
      setReady(true);
    })();
    return () => {
      alive = false;
      writer.clear();
    };
  }, [writer, question, reduced]);

  /* 키보드가 올라오면 답 칸이 보이도록 양피지를 올린다 */
  const fitKeyboard = useCallback(() => {
    const vv = window.visualViewport;
    if (!vv || !areaRef.current) return;
    const bottom = areaRef.current.getBoundingClientRect().bottom + shift;
    setShift(Math.max(0, bottom + 16 - (vv.offsetTop + vv.height)));
  }, [shift]);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    vv.addEventListener("resize", fitKeyboard);
    return () => vv.removeEventListener("resize", fitKeyboard);
  }, [fitKeyboard]);

  const turnPage = async () => {
    setShift(0);
    setState("out");
    await wait(reduced ? 300 : 750);
    onDone();
  };

  const skip = async () => {
    if (busy) return;
    setBusy(true);
    writer.clear();
    writer.away();
    markPassed(window.localStorage, question.key);
    await turnPage();
  };

  const leave = async () => {
    if (busy || !hasValue || !rootRef.current || !areaRef.current) return;
    setBusy(true);
    fields.current.forEach((f) => f.current && f.current.input && f.current.input.blur());
    writer.clear();
    writer.away();
    const store = window.localStorage;
    saveAnswer(store, question, isList ? values : values[0]);
    markPassed(store, question.key);
    const root = rootRef.current;
    const area = writer.rel(areaRef.current);
    const glyphs = Array.from(areaRef.current.querySelectorAll<HTMLElement>(".j-g"));
    evaporate(glyphs, (el) => writer.rel(el), root, reduced);
    const { point, isNew } = addLight(store, question.key);
    const rootRect = root.getBoundingClientRect();
    const flight = (async () => {
      if (!isNew) return;
      await wait(reduced ? 0 : 900);
      await flyToSky(root, { x: area.l + area.w / 2, y: area.t - 8 }, { x: point.x * rootRect.width, y: point.y * rootRect.height }, reduced);
      notifySky(question.key);
    })();
    await wait(reduced ? 200 : 1100);
    if (reactRef.current) await writer.write(reactRef.current, question.reaction);
    writer.away();
    await flight;
    await wait(350);
    await turnPage();
  };

  const setAt = (i: number, v: string) => setValues((prev) => prev.map((x, j) => (j === i ? v : x)));

  return (
    <div
      className={`${styles.sheet} ${state === "in" ? styles.sheetIn : ""} ${state === "out" ? styles.sheetOut : ""}`}
      style={shift ? { transform: `translateY(${-shift}px)` } : undefined}
      data-question-ready={ready ? "true" : "false"}
    >
      <div className={styles.label}>{label}</div>
      <div ref={qRef} className={`${styles.question} j-ink-q`} />
      <div ref={areaRef}>
        {isList ? (
          values.map((v, i) => (
            <div key={i} className={styles.listRow}>
              <span className={styles.rank}>{i + 1}위</span>
              <InkField
                writer={writer}
                value={v}
                onChange={(nv) => setAt(i, nv)}
                ariaLabel={`${i + 1}위`}
                placeholder={i === 0 ? "여기를 눌러 적어 주세요" : " "}
                onFocus={fitKeyboard}
                fieldRef={fields.current[i]}
              />
            </div>
          ))
        ) : (
          <InkField
            writer={writer}
            value={values[0]}
            onChange={(nv) => setAt(0, nv)}
            ariaLabel="답"
            placeholder={question.placeholder}
            onFocus={fitKeyboard}
            onEnter={leave}
            fieldRef={fields.current[0]}
          />
        )}
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.skip} onClick={skip} disabled={busy}>
          넘어가기
        </button>
        <button type="button" className={styles.leave} onClick={leave} disabled={busy || !hasValue}>
          남기기
        </button>
      </div>
      <div ref={reactRef} className={`${styles.reaction} j-ink-r`} />
    </div>
  );
}
```

- [ ] **Step 2: ChapterPage 작성**

`src/features/journal/ChapterPage.tsx`:

```tsx
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import ChapterCover from "./components/ChapterCover";
import JournalFrame from "./components/JournalFrame";
import QuestionSheet from "./components/QuestionSheet";
import { useInkWriter, useReducedMotion } from "./ink/hooks";
import { afterQuestion, resumeIndex } from "./progress";
import { ChapterNo, chapterInfo, chapterLabel, PHOTO_CHAPTER, questionsOf } from "./questions";

export default function ChapterPage({ chapter }: { chapter: ChapterNo }) {
  const router = useRouter();
  const info = chapterInfo(chapter);
  const questions = questionsOf(chapter);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [phase, setPhase] = useState<"cover" | "sheet">("cover");
  const [index, setIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!router.isReady) return;
    const q = Number(router.query.q);
    if (router.query.q !== undefined && Number.isInteger(q) && q >= 0 && q < questions.length) {
      setIndex(q);
      setPhase("sheet");
    } else {
      setIndex(resumeIndex(window.localStorage, chapter));
    }
  }, [router.isReady, router.query.q, chapter, questions.length]);

  const endCover = useCallback(() => setPhase("sheet"), []);

  /* 다음 장 배경을 미리 받아 둔다 */
  useEffect(() => {
    const nextImage = chapter < 5 ? chapterInfo(chapter + 1).image : PHOTO_CHAPTER.image;
    const img = new Image();
    img.src = nextImage;
  }, [chapter]);

  const next = useCallback(() => {
    if (index == null) return;
    const href = afterQuestion(chapter, index);
    if (href.startsWith(`/river/${chapter}?q=`)) {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      router.replace({ pathname: router.pathname, query: { q: nextIndex } }, undefined, { shallow: true });
    } else {
      router.push(href);
    }
  }, [chapter, index, router]);

  return (
    <JournalFrame
      image={info.image}
      lit={phase === "cover"}
      rootRef={rootRef}
      topbar={phase === "sheet" && index != null ? { position: `${index + 1} / ${questions.length}` } : null}
    >
      {phase === "cover" && <ChapterCover info={info} onDone={endCover} />}
      {phase === "sheet" && index != null && writer && (
        <QuestionSheet
          key={questions[index].key}
          question={questions[index]}
          label={chapterLabel(info)}
          writer={writer}
          reduced={reduced}
          rootRef={rootRef}
          onDone={next}
        />
      )}
    </JournalFrame>
  );
}
```

- [ ] **Step 3: 1~5장 페이지 교체**

`pages/river/1/index.tsx` ~ `pages/river/5/index.tsx`를 각각 아래처럼 바꾼다. 숫자만 다르다.

`pages/river/1/index.tsx`:

```tsx
import ChapterPage from "../../../src/features/journal/ChapterPage";

export default function Chapter1Page() {
  return <ChapterPage chapter={1} />;
}
```

`pages/river/2/index.tsx`:

```tsx
import ChapterPage from "../../../src/features/journal/ChapterPage";

export default function Chapter2Page() {
  return <ChapterPage chapter={2} />;
}
```

`pages/river/3/index.tsx`:

```tsx
import ChapterPage from "../../../src/features/journal/ChapterPage";

export default function Chapter3Page() {
  return <ChapterPage chapter={3} />;
}
```

`pages/river/4/index.tsx`:

```tsx
import ChapterPage from "../../../src/features/journal/ChapterPage";

export default function Chapter4Page() {
  return <ChapterPage chapter={4} />;
}
```

`pages/river/5/index.tsx`:

```tsx
import ChapterPage from "../../../src/features/journal/ChapterPage";

export default function Chapter5Page() {
  return <ChapterPage chapter={5} />;
}
```

- [ ] **Step 4: 브라우저 자동 확인 스크립트(1장 → 2장)**

`scripts/e2e-journal.mjs`:

```js
// 사용: yarn dev 실행 중에 `node scripts/e2e-journal.mjs http://localhost:3000 [chapter|full]`
import { chromium } from "playwright-core";
import { chromePath } from "./chrome-path.mjs";

const base = process.argv[2] || "http://localhost:3000";
const scope = process.argv[3] || "chapter";
const browser = await chromium.launch({ executablePath: chromePath() });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const ok = (cond, msg) => {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("ok -", msg);
};
const ready = () => page.waitForSelector("[data-question-ready='true']", { timeout: 20000 });

await page.goto(base + "/river/1", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.getByRole("button", { name: "화면을 눌러 시작하기" }).click();

await ready();
await page.getByLabel("답").fill("버텼다");
await page.getByRole("button", { name: "남기기" }).click();
await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "1", null, { timeout: 15000 });
ok(true, "1번 남기기 → 2번 질문");

await ready();
await page.getByRole("button", { name: "넘어가기" }).click();
await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "2", null, { timeout: 15000 });
ok(true, "2번 넘어가기 → 3번 질문");

await ready();
await page.getByLabel("1위").fill("제주 여행");
await page.getByRole("button", { name: "남기기" }).click();
await page.waitForURL("**/river/2", { timeout: 20000 });
ok(true, "1장 마지막 → 2장으로 바로 이동");

const stored = await page.evaluate(() => ({
  a1: localStorage.getItem("answer1"),
  a3: localStorage.getItem("answer3"),
  sky: Object.keys(JSON.parse(localStorage.getItem("sky2026") || "{}")).length,
}));
ok(stored.a1 === "버텼다", "answer1 저장 형식 유지");
ok(stored.a3 === '["제주 여행","",""]', "answer3 저장 형식 유지(JSON 배열)");
ok(stored.sky === 2, "빛 2개(넘어간 질문은 빛 없음)");

await page.goto(base + "/river/2?q=0", { waitUntil: "networkidle" });
await ready();
ok((await page.getByLabel("모은 빛 2개").count()) === 1, "새로고침 뒤에도 빛 2개");

if (scope === "full") {
  await page.goto(base + "/river/contents", { waitUntil: "networkidle" });
  ok((await page.getByText("1장 · 올해의 순간").count()) === 1, "목차에 1장");
  ok((await page.getByText("●○●").count()) === 1, "목차 1장 진행 점 ●○●");
  await page.getByText("2장 · 사람").click();
  await page.waitForURL("**/river/2**");
  ok(true, "목차 → 2장");
}

ok(errors.length === 0, "페이지 오류 없음 " + JSON.stringify(errors));
await browser.close();
```

- [ ] **Step 5: 확인**

Run: `npx tsc --noEmit && yarn -s test`
Expected: 오류 없음, PASS

Run: `yarn dev`를 띄운 다른 터미널에서
- `node scripts/e2e-journal.mjs http://localhost:3000`
- `node scripts/measure-firefly.mjs "http://localhost:3000/river/1?q=0"`

Expected:
- e2e: 모든 줄이 `ok -`로 끝나고 종료 코드 0
- 측정: 종료 코드 0(느린 프레임 2% 이하, 최대 이동 16px 이하, `jerk_p95` 8 이하)
- 휴대폰 크기 브라우저에서 확인: 장 표지 → 반딧불 질문 → 남기기(증발 → 반딧불 비행 → 반응 문구) → 다음 질문 → 3번째 뒤 2장 표지

- [ ] **Step 6: Commit**

```bash
git add src/features/journal pages/river/1 pages/river/2 pages/river/3 pages/river/4 pages/river/5 scripts/e2e-journal.mjs
git commit -m "feat: 양피지 한 장에 질문 하나, 1~5장 화면과 장 자동 넘김"
```

---

### Task 8: 첫 화면과 목차

**Files:**
- Create: `src/features/journal/CoverPage.tsx`, `src/features/journal/ContentsPage.tsx`, `pages/river/contents.tsx`
- Modify: `pages/river/index.tsx` (전체 교체)

**Interfaces:**
- Consumes: `extractPublicId`, `getOrCreateDraftId`, `NAME_KEY`, `PREVIOUS_KEY`, `resumeHref`, `chapterStatus`, `photosComplete`, `QUESTION_CHAPTERS`, `PHOTO_CHAPTER`, `CLOSING_CHAPTER`, `chapterLabel`, `JournalFrame`, `styles`
- Produces: `/river`(첫 화면), `/river/contents`(목차). 이름 입력칸은 `aria-label="이름"`이다.

- [ ] **Step 1: 첫 화면**

`src/features/journal/CoverPage.tsx`:

```tsx
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { extractPublicId } from "../pastLink/extractPublicId";
import { getOrCreateDraftId } from "../record/draft";
import { NAME_KEY, PREVIOUS_KEY } from "../record/storage";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { resumeHref } from "./progress";

type Past = "none" | "first" | "linking" | "checking" | "found" | "failed";

export default function CoverPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [past, setPast] = useState<Past>("none");
  const [link, setLink] = useState("");
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) || "");
    const prev = localStorage.getItem(PREVIOUS_KEY);
    if (prev) {
      setLinkedId(prev);
      setPast("found");
    }
  }, []);

  const connect = async () => {
    const publicId = extractPublicId(link);
    if (!publicId) {
      setPast("failed");
      setMessage("링크나 아이디를 다시 확인해 주세요.");
      return;
    }
    setPast("checking");
    try {
      const res = await fetch("/api/past-record/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, publicId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setLinkedId(publicId);
        setPast("found");
      } else {
        setPast("failed");
        setMessage(json.message || "작년 기록을 찾지 못했어요.");
      }
    } catch {
      setPast("failed");
      setMessage("잠시 후 다시 시도해 주세요.");
    }
  };

  const start = () => {
    getOrCreateDraftId(localStorage);
    if (past === "found" && linkedId) localStorage.setItem(PREVIOUS_KEY, linkedId);
    else localStorage.removeItem(PREVIOUS_KEY);
    router.push(resumeHref(localStorage));
  };

  const canStart = name.trim() !== "" && (past === "first" || past === "found" || past === "failed");

  return (
    <JournalFrame image="/img/river_0.webp" topbar={null}>
      <div className={styles.center}>
        <div className={styles.kicker}>A YEAR-END JOURNAL</div>
        <div className={styles.title}>
          Adieu,
          <br />
          2026
        </div>
        <div className={styles.sub}>올해를 천천히 적어 내려가는 밤</div>
        <input
          aria-label="이름"
          className={styles.sign}
          value={name}
          placeholder="이름"
          onChange={(e) => {
            setName(e.target.value);
            localStorage.setItem(NAME_KEY, e.target.value);
          }}
        />
        <div className={styles.note}>이름을 적어 주세요</div>

        {name.trim() && (
          <div style={{ marginTop: 24 }}>
            <div className={styles.sub} style={{ marginTop: 0 }}>작년에도 Adieu 했어요?</div>
            <div style={{ marginTop: 10 }}>
              <button type="button" className={`${styles.pill} ${past === "linking" || past === "checking" || past === "found" || past === "failed" ? styles.pillOn : ""}`} onClick={() => setPast(past === "found" ? "found" : "linking")}>
                했어요
              </button>
              <button type="button" className={`${styles.pill} ${past === "first" ? styles.pillOn : ""}`} onClick={() => { setPast("first"); setLinkedId(null); }}>
                처음이에요
              </button>
            </div>
            {(past === "linking" || past === "checking" || past === "failed") && (
              <div style={{ marginTop: 14 }}>
                <input aria-label="작년 결과 링크" className={styles.sign} value={link} placeholder="작년 결과 링크나 아이디" onChange={(e) => setLink(e.target.value)} />
                <button type="button" className={styles.pill} style={{ marginTop: 10 }} disabled={past === "checking" || !link.trim()} onClick={connect}>
                  {past === "checking" ? "찾는 중…" : "연결하기"}
                </button>
                {past === "failed" && <div className={styles.note}>{message} 비교 없이 계속할 수도 있어요.</div>}
              </div>
            )}
            {past === "found" && <div className={styles.note}>작년 기록을 찾았어요. 엔딩에서 같이 들려줄게요.</div>}
          </div>
        )}

        {canStart && (
          <button type="button" className={styles.pill} style={{ marginTop: 26 }} onClick={start}>
            펜을 들다
          </button>
        )}
      </div>
    </JournalFrame>
  );
}
```

`pages/river/index.tsx` 전체:

```tsx
import CoverPage from "../../src/features/journal/CoverPage";

export default function RiverCoverPage() {
  return <CoverPage />;
}
```

- [ ] **Step 2: 목차**

`src/features/journal/ContentsPage.tsx`:

```tsx
import Link from "next/link";
import { useEffect, useState } from "react";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { chapterStatus, photosComplete } from "./progress";
import { ChapterInfo, chapterLabel, CLOSING_CHAPTER, ChapterNo, PHOTO_CHAPTER, QUESTION_CHAPTERS } from "./questions";

type Row = { info: ChapterInfo; dots: string; done: boolean };

export default function ContentsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    const s = window.localStorage;
    const qRows = QUESTION_CHAPTERS.map((info) => {
      const st = chapterStatus(s, info.no as ChapterNo);
      return { info, dots: st.answered.map((a) => (a ? "●" : "○")).join(""), done: st.passedAll };
    });
    const photos = photosComplete(s);
    setRows([...qRows, { info: PHOTO_CHAPTER, dots: photos ? "✦" : "대표 1 + 5~10장", done: photos }, { info: CLOSING_CHAPTER, dots: "비밀 단어", done: false }]);
  }, []);
  const nowIndex = rows.findIndex((r) => !r.done);

  return (
    <JournalFrame image="/img/river_2.webp" topbar={{ position: "목차" }}>
      <div className={`${styles.sheet} ${styles.sheetIn}`}>
        <div className={styles.label}>CONTENTS</div>
        <div className={styles.question} style={{ textAlign: "center", minHeight: 0, marginBottom: 12 }}>
          목차
        </div>
        {rows.map((r, i) => (
          <Link key={r.info.no} href={r.info.href} className={`${styles.tocRow} ${i === nowIndex ? styles.tocNow : ""}`}>
            <b>{chapterLabel(r.info)}</b>
            <span className={styles.dots}>
              {r.dots}
              {r.done && r.info.no <= 5 ? " ✦" : ""}
            </span>
          </Link>
        ))}
      </div>
    </JournalFrame>
  );
}
```

`pages/river/contents.tsx`:

```tsx
import ContentsPage from "../../src/features/journal/ContentsPage";

export default function RiverContentsPage() {
  return <ContentsPage />;
}
```

- [ ] **Step 3: e2e에 첫 화면 단계 추가**

`scripts/e2e-journal.mjs`에서 아래 세 줄을

```js
await page.goto(base + "/river/1", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
```

다음으로 바꾼다:

```js
await page.goto(base + "/river", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.getByLabel("이름").fill("테스트");
await page.getByRole("button", { name: "처음이에요", exact: true }).click();
await page.getByRole("button", { name: "펜을 들다" }).click();
await page.waitForURL("**/river/1");
ok(true, "첫 화면 → 1장");
ok((await page.evaluate(() => !!localStorage.getItem("draftId"))), "draftId 생성");
```

- [ ] **Step 4: 확인**

Run: `npx tsc --noEmit && yarn -s test`
Expected: 오류 없음, PASS

Run: dev 서버에서 `node scripts/e2e-journal.mjs http://localhost:3000 full`
Expected: 모든 단계 `ok`, 목차에서 1장 진행 점이 `●○●`

- [ ] **Step 5: Commit**

```bash
git add src/features/journal/CoverPage.tsx src/features/journal/ContentsPage.tsx pages/river/index.tsx pages/river/contents.tsx scripts/e2e-journal.mjs
git commit -m "feat: 밤 그림 첫 화면(이름·작년 기록 연결)과 양피지 목차"
```

---

### Task 9: 6장 사진과 마치며(봉인)

**Files:**
- Create: `src/features/journal/PhotoPage.tsx`, `src/features/journal/SealPage.tsx`
- Modify: `src/features/photoUpload/PhotoPicker.tsx` (화면 부분 클래스만), `pages/river/6/index.tsx`, `pages/river/end/index.tsx` (전체 교체)

**Interfaces:**
- Consumes: `PhotoPicker`, `collectSubmission`, `getOrCreateDraftId`, `InkField`, `JournalFrame`, `ChapterCover`, `useInkWriter`, `useReducedMotion`, `PHOTO_CHAPTER`, `CLOSING_CHAPTER`, `chapterLabel`
- Produces: "라디오 켜기"를 누르면 `/river/finale/{publicId}`로 간다.

- [ ] **Step 1: PhotoPicker 색을 양피지용으로**

`src/features/photoUpload/PhotoPicker.tsx`의 return 블록에서 클래스만 바꾼다(로직은 그대로).

| 지금 | 바꾼 뒤 |
|---|---|
| `className="flex flex-col items-center text-center text-white"` | `className="flex flex-col items-center text-center text-[#2a1c0e]"` |
| `className="inline-block bg-white text-black px-4 py-2 rounded-lg cursor-pointer mb-4"` | `className="inline-block border border-[#2a1c0e] rounded-full px-5 py-2 cursor-pointer mb-4 min-h-[44px]"` |
| `className="inline-block bg-white text-black px-4 py-2 rounded cursor-pointer mb-2"` | `className="inline-block border border-[#2a1c0e] rounded-full px-5 py-2 cursor-pointer mb-2 min-h-[44px]"` |
| `{card(main, "w-64 h-64")}` | `{card(main, "w-56 h-56")}` |
| `{more.map((i) => card(i, "w-32 h-32"))}` | `{more.map((i) => card(i, "w-24 h-24"))}` |
| `<div className="w-3/4 grid grid-cols-3 gap-4 mb-6">` | `<div className="w-full grid grid-cols-3 gap-3 mb-6">` |

`card` 함수의 바깥 `<div key={item.id} className="relative">`는 폴라로이드 모양으로 바꾼다:

```tsx
    <div key={item.id} className="relative bg-white p-1.5 pb-5 shadow-[0_6px_14px_rgba(0,0,0,.35)]" style={{ transform: `rotate(${item.id.charCodeAt(item.id.length - 1) % 2 ? 2 : -2}deg)` }}>
```

- [ ] **Step 2: 6장 사진 화면**

`src/features/journal/PhotoPage.tsx`:

```tsx
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import PhotoPicker from "../photoUpload/PhotoPicker";
import ChapterCover from "./components/ChapterCover";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { useInkWriter, useReducedMotion } from "./ink/hooks";
import { chapterLabel, PHOTO_CHAPTER } from "./questions";

export default function PhotoPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [phase, setPhase] = useState<"cover" | "sheet">("cover");
  const [ready, setReady] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  useEffect(() => setUserName(localStorage.getItem("name")), []);
  const endCover = useCallback(() => setPhase("sheet"), []);
  const onReadyChange = useCallback((v: boolean) => setReady(v), []);
  useEffect(() => {
    if (phase !== "sheet" || !writer || !qRef.current || qRef.current.childNodes.length) return;
    const t = setTimeout(() => {
      if (qRef.current) writer.write(qRef.current, "올해의 대표 사진을 정하자면?").then(() => writer.away());
    }, 650);
    return () => clearTimeout(t);
  }, [phase, writer]);

  return (
    <JournalFrame image={PHOTO_CHAPTER.image} lit={phase === "cover"} rootRef={rootRef} topbar={phase === "sheet" ? { position: "사진" } : null}>
      {phase === "cover" && <ChapterCover info={PHOTO_CHAPTER} onDone={endCover} />}
      {phase === "sheet" && (
        <div className={`${styles.sheet} ${styles.sheetIn}`}>
          <div className={styles.label}>{chapterLabel(PHOTO_CHAPTER)}</div>
          <div ref={qRef} className={`${styles.question} j-ink-q`} />
          <PhotoPicker userName={userName} onReadyChange={onReadyChange} />
          <div className={styles.actions} style={{ justifyContent: "center" }}>
            {ready ? (
              <Link href="/river/end" className={styles.leave} style={{ display: "inline-flex", alignItems: "center" }}>
                다 골랐어!
              </Link>
            ) : (
              <span className={styles.note} style={{ color: "#6b4a24" }}>대표 사진 1장과 사진 5장 이상이 올라가면 다음으로 갈 수 있어요.</span>
            )}
          </div>
        </div>
      )}
    </JournalFrame>
  );
}
```

`pages/river/6/index.tsx` 전체:

```tsx
import PhotoPage from "../../../src/features/journal/PhotoPage";

export default function RiverPhotoPage() {
  return <PhotoPage />;
}
```

- [ ] **Step 3: 마치며(봉인)**

`src/features/journal/SealPage.tsx`:

```tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { getOrCreateDraftId } from "../record/draft";
import { collectSubmission } from "../submit/collectSubmission";
import ChapterCover from "./components/ChapterCover";
import InkField from "./components/InkField";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { useInkWriter, useReducedMotion } from "./ink/hooks";
import { chapterLabel, CLOSING_CHAPTER } from "./questions";

const MIN_SECRET = 4;

export default function SealPage() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [phase, setPhase] = useState<"cover" | "sheet">("cover");
  const [secret, setSecret] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [needPhotos, setNeedPhotos] = useState(false);
  const [publicId, setPublicId] = useState<string | null>(null);
  const endCover = useCallback(() => setPhase("sheet"), []);
  const secretOk = Array.from(secret.trim()).length >= MIN_SECRET;

  useEffect(() => {
    if (phase !== "sheet" || !writer || !qRef.current || qRef.current.childNodes.length) return;
    const t = setTimeout(() => {
      if (qRef.current) writer.write(qRef.current, "내년에 이 기록을 찾을 비밀 단어를 정해 줘").then(() => writer.away());
    }, 650);
    return () => clearTimeout(t);
  }, [phase, writer]);

  const seal = async () => {
    if (!secretOk || sending) return;
    setSending(true);
    setError("");
    setNeedPhotos(false);
    try {
      getOrCreateDraftId(localStorage);
      const payload = collectSubmission(localStorage, secret);
      if (!payload.photos) {
        setNeedPhotos(true);
        setError("대표 사진이 아직 없어요.");
        return;
      }
      const res = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.publicId) setPublicId(json.publicId);
      else {
        setError(json.message || "저장 중 문제가 생겼어요. 다시 보내 주세요.");
        if (res.status === 400 && /사진/.test(json.message || "")) setNeedPhotos(true);
      }
    } catch {
      setError("네트워크가 불안정해요. 다시 보내 주세요.");
    } finally {
      setSending(false);
    }
  };

  return (
    <JournalFrame image={CLOSING_CHAPTER.image} lit={phase === "cover"} rootRef={rootRef} topbar={phase === "sheet" ? { position: "마치며" } : null}>
      {phase === "cover" && <ChapterCover info={CLOSING_CHAPTER} onDone={endCover} />}
      {phase === "sheet" && !publicId && (
        <div className={`${styles.sheet} ${styles.sheetIn}`}>
          <div className={styles.label}>{chapterLabel(CLOSING_CHAPTER)}</div>
          <div ref={qRef} className={`${styles.question} j-ink-q`} />
          <InkField writer={writer} value={secret} onChange={setSecret} ariaLabel="비밀 단어" placeholder={`${MIN_SECRET}자 이상`} onEnter={seal} />
          <div className={styles.actions} style={{ justifyContent: "flex-end" }}>
            <button type="button" className={styles.leave} disabled={!secretOk || sending} onClick={seal}>
              {sending ? "봉인하는 중…" : "봉인하기"}
            </button>
          </div>
          {error && (
            <div className={styles.reaction} style={{ color: "#7a4c1c" }}>
              {error}{" "}
              {needPhotos && (
                <Link href="/river/6" style={{ textDecoration: "underline" }}>
                  사진 단계로 돌아가기
                </Link>
              )}
            </div>
          )}
        </div>
      )}
      {phase === "sheet" && publicId && (
        <div className={`${styles.sheet} ${styles.sheetIn}`} style={{ textAlign: "center" }}>
          <div className={styles.label}>봉인 완료</div>
          <div className={styles.question} style={{ minHeight: 0 }}>올해의 기록을 봉인했어요</div>
          <p style={{ marginTop: 16, fontSize: 13 }}>내 결과 링크</p>
          <p style={{ wordBreak: "break-all", fontSize: 13, background: "rgba(255,255,255,.35)", padding: 8, borderRadius: 6 }}>{`${window.location.origin}/river/ending_credit/${publicId}`}</p>
          <p style={{ marginTop: 12, fontSize: 13 }}>내 비밀 단어</p>
          <p style={{ fontSize: 20, fontFamily: "'Nanum Myeongjo', serif", fontWeight: 700 }}>{secret.trim()}</p>
          <p style={{ marginTop: 12, fontSize: 12, color: "#6b4a24" }}>
            내년에 작년 기록을 찾을 때 필요해요. 캡처해 두세요!
            <br />
            (둘 중 하나만 있어도 찾을 수 있어요)
          </p>
          <button type="button" className={styles.leave} style={{ marginTop: 20 }} onClick={() => router.push(`/river/finale/${publicId}`)}>
            라디오 켜기
          </button>
        </div>
      )}
    </JournalFrame>
  );
}
```

`pages/river/end/index.tsx` 전체:

```tsx
import SealPage from "../../../src/features/journal/SealPage";

export default function RiverEndPage() {
  return <SealPage />;
}
```

- [ ] **Step 4: 확인**

Run: `npx tsc --noEmit && yarn -s test`
Expected: 오류 없음, PASS

dev 서버의 휴대폰 크기 브라우저에서 확인한다.
- `/river/6`: 사진 장 표지 → 양피지 위에 사진 고르기 버튼과 폴라로이드 카드가 보인다(Cloudinary 업로드 동작은 기존과 같다).
- `/river/end`: 마치며 표지 → 반딧불이 안내를 쓴다. 비밀 단어가 3자면 봉인이 꺼져 있고 4자면 켜진다. 사진 없이 봉인하면 "사진 단계로 돌아가기"가 보인다.

- [ ] **Step 5: Commit**

```bash
git add src/features/journal/PhotoPage.tsx src/features/journal/SealPage.tsx src/features/photoUpload/PhotoPicker.tsx pages/river/6/index.tsx pages/river/end/index.tsx
git commit -m "feat: 6장 사진(폴라로이드)과 마치며 봉인 화면"
```

---

### Task 10: 마지막 장면과 라디오 글꼴

**Files:**
- Create: `src/features/journal/finale/Finale.tsx`, `pages/river/finale/[publicId].tsx`
- Modify: `src/features/radio/Radio.tsx` (제목 글꼴 1곳)

**Interfaces:**
- Consumes: `loadSky`, `SkyPoint`, `useReducedMotion`, `PHOTO_CHAPTER`
- Produces: `<Finale image name points reduced onEnd />`

- [ ] **Step 1: Finale 작성(시안 finale-v4의 캔버스 코드를 옮김)**

`src/features/journal/finale/Finale.tsx`:

```tsx
import { useEffect, useRef, useState } from "react";
import type { SkyPoint } from "../sky/skyStore";

type Props = { image: string; name: string; points: SkyPoint[]; reduced: boolean; onEnd: () => void };
type Part = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; seed: number; spark: boolean };

export default function Finale({ image, name, points, reduced, onEnd }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const [onAir, setOnAir] = useState(false);
  const [lamp, setLamp] = useState(false);
  const endRef = useRef(onEnd);
  endRef.current = onEnd; // 부모가 새 함수를 넘겨도 애니메이션을 다시 시작하지 않도록 참조로만 쓴다

  useEffect(() => {
    if (reduced) {
      setOnAir(true);
      setLamp(true);
      const t = setTimeout(() => endRef.current(), 2000);
      return () => clearTimeout(t);
    }
    const root = rootRef.current!;
    const cv = cvRef.current!;
    const bg = bgRef.current!;
    const W = root.clientWidth;
    const H = root.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.scale(dpr, dpr);
    const pts = points.slice();
    while (pts.length < 5) pts.push({ x: 0.15 + Math.random() * 0.7, y: 0.06 + Math.random() * 0.14 });
    const stars = pts.map((p) => ({ sx: p.x * W, sy: p.y * H, d: Math.random() * 500, hist: [] as [number, number][] }));
    const parts: Part[] = [];
    const glow = (x: number, y: number, r: number, a: number, col: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    };
    const emit = (x: number, y: number, n: number, spread: number, up: number) => {
      for (let i = 0; i < n && parts.length < 400; i++)
        parts.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.5, vx: (Math.random() - 0.5) * 0.9, vy: -(up * (0.6 + Math.random())), life: 0, max: 40 + Math.random() * 50, size: 3 + Math.random() * 7, seed: Math.random() * 10, spark: Math.random() < 0.12 });
    };
    const fireColor = (k: number) => {
      if (k < 0.25) return `255,${(245 - k * 200) | 0},${(200 - k * 600) | 0}`;
      if (k < 0.6) return `255,${(195 - (k - 0.25) * 250) | 0},40`;
      return `${(255 - (k - 0.6) * 200) | 0},${(108 - (k - 0.6) * 150) | 0},20`;
    };
    const stepParts = (now: number) => {
      ctx.globalCompositeOperation = "lighter";
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life++;
        const k = p.life / p.max;
        if (k >= 1) {
          parts.splice(i, 1);
          continue;
        }
        p.vx += Math.sin(now / 180 + p.seed + p.y / 40) * 0.06;
        p.vy -= 0.025;
        p.x += p.vx;
        p.y += p.vy;
        if (p.spark) glow(p.x, p.y, 2.2, 1 - k, "255,230,160");
        else glow(p.x, p.y, p.size * (1 - k * 0.55) * 2.2, (1 - k) * 0.55, fireColor(k));
      }
      ctx.globalCompositeOperation = "source-over";
    };
    const cx = W / 2;
    const cy = H * 0.46;
    const t0 = performance.now();
    let raf = 0;
    let lit = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const f = (now: number) => {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      if (t < 2600) {
        ctx.globalCompositeOperation = "lighter";
        stars.forEach((s) => {
          const k = Math.max(0, Math.min(1, (t - s.d) / 2000));
          const e = k * k * (3 - 2 * k);
          const sw = Math.sin(k * Math.PI) * 40 * (s.sx < cx ? -1 : 1);
          const x = s.sx + (cx - s.sx) * e + sw;
          const y = s.sy + (cy - s.sy) * e;
          glow(x, y, 10, 0.6, "255,220,130");
          glow(x, y, 2.4, 1, "255,250,225");
          if (k > 0 && k < 1) {
            s.hist.push([x, y]);
            if (s.hist.length > 9) s.hist.shift();
            s.hist.forEach((h, hi) => glow(h[0], h[1], 4 + hi * 0.4, 0.05 + hi * 0.03, "255,215,130"));
          }
        });
        const m = Math.max(0, (t - 1400) / 1200);
        if (m > 0) glow(cx, cy, 10 + m * 36, 0.55 * m, "255,215,120");
        ctx.globalCompositeOperation = "source-over";
        stepParts(now);
        bg.style.filter = `brightness(${0.32 - 0.12 * Math.min(1, t / 2600)}) saturate(.8)`;
      } else if (t < 4200) {
        const u = (t - 2600) / 1600;
        const pul = 1 + Math.sin(u * Math.PI * 5) * 0.12 * u;
        ctx.globalCompositeOperation = "lighter";
        glow(cx, cy, (46 + u * 20) * pul, 0.75, "255,200,90");
        glow(cx, cy, 14 * pul, 1, "255,250,230");
        ctx.globalCompositeOperation = "source-over";
        emit(cx, cy, Math.floor(2 + u * 7), 16 + u * 20, 1 + u * 1.2);
        stepParts(now);
      } else if (t < 7200) {
        const v = (t - 4200) / 3000;
        const y = cy - (cy + 120) * v * v;
        ctx.globalCompositeOperation = "lighter";
        glow(cx, y, 70 + v * 40, 0.6, "255,170,60");
        glow(cx, y, 16, 1, "255,248,220");
        ctx.globalCompositeOperation = "source-over";
        emit(cx, y + 10, 12, 26 + v * 30, 1.6 + v * 2.5);
        stepParts(now);
        const warm = Math.min(1, v * 1.4);
        ctx.fillStyle = `rgba(255,120,40,${0.16 * warm})`;
        ctx.fillRect(0, 0, W, H);
        bg.style.filter = `brightness(${0.2 + 0.25 * warm}) saturate(${0.8 + 0.6 * warm}) sepia(${0.4 * warm})`;
      } else if (t < 9000) {
        const w = (t - 7200) / 1800;
        stepParts(now);
        ctx.fillStyle = `rgba(0,0,0,${0.55 * w})`;
        ctx.fillRect(0, 0, W, H);
        bg.style.filter = `brightness(${0.45 - 0.37 * w}) saturate(.9)`;
        if (Math.random() < 0.5) emit(Math.random() * W, -10, 1, 4, -0.2);
      } else {
        stepParts(now);
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(0, 0, W, H);
        if (!lit) {
          lit = true;
          setOnAir(true);
          timers.push(setTimeout(() => setLamp(true), 300));
          timers.push(setTimeout(() => setLamp(false), 420));
          timers.push(setTimeout(() => setLamp(true), 560));
          timers.push(setTimeout(() => endRef.current(), 2600));
        }
      }
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, [points, reduced]);

  return (
    <div ref={rootRef} style={{ position: "relative", width: "100%", height: "100dvh", overflow: "hidden", background: "#070605" }}>
      <div ref={bgRef} style={{ position: "absolute", inset: 0, backgroundImage: `url(${image})`, backgroundSize: "cover", backgroundPosition: "center", filter: "brightness(.32) saturate(.85)" }} />
      <canvas ref={cvRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", top: "36%", left: 0, right: 0, textAlign: "center", opacity: onAir ? 1 : 0, transition: "opacity 1.2s" }}>
        <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 4, fontSize: 12, fontWeight: 700, letterSpacing: ".12em", background: lamp ? "#e0262b" : "#3a1010", color: lamp ? "#fff" : "#7a4a4a", boxShadow: lamp ? "0 0 18px 4px rgba(255,60,60,.55)" : "none" }}>
          ON AIR
        </span>
        <div style={{ fontFamily: "'Nanum Myeongjo', serif", fontWeight: 800, fontSize: 30, color: "#f3e6c8", marginTop: 16, letterSpacing: ".06em" }}>
          Adieu FM <b style={{ color: "#ffcc66" }}>20.26</b>
        </div>
        <div style={{ fontSize: 12, color: "rgba(243,230,200,.7)", marginTop: 10 }}>오늘 사연은 {name} 님이 보내 주셨어요</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 마지막 장면 페이지**

`pages/river/finale/[publicId].tsx`:

```tsx
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import Finale from "../../../src/features/journal/finale/Finale";
import { useReducedMotion } from "../../../src/features/journal/ink/hooks";
import { PHOTO_CHAPTER } from "../../../src/features/journal/questions";
import { loadSky, SkyPoint } from "../../../src/features/journal/sky/skyStore";

export default function FinalePage() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [data, setData] = useState<{ name: string; points: SkyPoint[] } | null>(null);
  useEffect(() => {
    const map = loadSky(window.localStorage);
    setData({ name: localStorage.getItem("name") || "", points: Object.keys(map).map((k) => map[k]) });
  }, []);
  const publicId = typeof router.query.publicId === "string" ? router.query.publicId : "";
  const onEnd = useCallback(() => {
    if (publicId) router.replace(`/river/ending_credit/${publicId}`);
  }, [publicId, router]);
  if (!data || !router.isReady) return <div style={{ height: "100dvh", background: "#070605" }} />;
  return <Finale image={PHOTO_CHAPTER.image} name={data.name} points={data.points} reduced={reduced} onEnd={onEnd} />;
}
```

- [ ] **Step 3: 라디오 제목 글꼴**

`src/features/radio/Radio.tsx`에서 헤더의 `<span className="font-bold tracking-widest">`를 아래로 바꾼다:

```tsx
        <span className="font-bold tracking-widest" style={{ fontFamily: "'Nanum Myeongjo', serif" }}>
```

라디오 본문은 Task 1에서 바꾼 전역 글꼴(고운바탕)을 그대로 따른다.

- [ ] **Step 4: 확인**

Run: `npx tsc --noEmit && yarn -s test && yarn build`
Expected: 오류 없음, PASS, 빌드 성공(`/river/finale/[publicId]` 라우트 포함)

dev 서버에서 localStorage에 `sky2026`가 몇 개 있는 상태로 `/river/finale/test` 열기
Expected: 빛이 모임(약 2.6초) → 불씨 → 타오르며 올라감 → 어두워짐 → ON AIR 깜빡임 → 약 2.6초 뒤 `/river/ending_credit/test`로 이동(없는 기록이면 "방송을 찾지 못했어요")

- [ ] **Step 5: Commit**

```bash
git add src/features/journal/finale pages/river/finale src/features/radio/Radio.tsx
git commit -m "feat: 모인 빛이 타오르며 라디오로 넘어가는 마지막 장면"
```

---

### Task 10b: 라디오 "한 줄 방송"과 끝난 뒤 코너 빛

설계 문서 4.6절이 요구 사항이다. 라디오 대본(`radioScript.ts`, `scriptText.ts`, `template.ts`)과 데이터 모델은 바꾸지 않는다.

**Files:**
- Create: `src/features/radio/broadcast.ts`(순수 함수), `src/features/radio/broadcast.test.ts`
- Create: `src/features/radio/RadioSky.tsx`(배경 그림 + 하늘의 빛 + 덮개), `src/features/radio/Polaroid.tsx`, `src/features/radio/radio.module.css`
- Modify: `src/features/radio/Radio.tsx`(전체 다시 작성, props `{ record, past }`는 그대로)
- Modify: `pages/river/finale/[publicId].tsx`(이동 직전에 `sessionStorage.setItem("adieuLive", publicId)`, 저장 실패는 무시)

**Interfaces:**
- Consumes: `buildRadioScript`, `Segment`, `CORNER_TITLES`, `skyPointFor`, `SkyMap`, `SkyPoint`, `flyToSky`, `useReducedMotion`, `PHOTO_CHAPTER`
- Produces (broadcast.ts):
  - `type Beat = { corner: number; segments: Segment[] }`
    - 한 번 탭에 보이는 단위다.
    - 목록 묶음(`id`가 `X-Y-n` 꼴이고 앞부분이 같은 연속 line)은 한 Beat로 합친다.
    - 그 밖의 line, player, share는 각각 한 Beat다.
  - `toBeats(segments: Segment[]): Beat[]`
  - `cornersOf(beats: Beat[]): number[]`: 나온 순서대로, 중복 없이 반환한다.
  - `splitQuotes(text: string): Array<{ text: string; quoted: boolean }>`
    - `"…"` 안쪽만 quoted다.
    - 따옴표 문자는 quoted 조각 밖에 둔다.
    - 짝이 안 맞으면 전체를 quoted=false로 둔다.
  - `skyFromAnswers(answers: Record<string, unknown>): SkyMap`
    - `answer1`~`answer23` 중 비어 있지 않은 것(문자열 trim, 배열 length)만 숫자 순서대로 `skyPointFor`로 쌓는다.
  - `photoPlan(photos: { main?: string; more?: string[] } | null): { main: string | null; scenes: string[]; pile: string[] }`
    - scenes는 more의 앞 최대 3장이다.
    - pile은 나머지 more다. 대표 사진은 pile에 넣지 않는다.
  - `lightStyleFor(segmentId: string): "normal" | "warm" | "dim"`
    - `3-6`은 dim이다.
    - `3-2`~`3-7`의 나머지는 warm이다.
    - 그 밖은 normal이다.

- [ ] **Step 1: broadcast.ts 테스트 먼저(TDD)**

다음을 테스트한다.
- toBeats가 `2-4-0`, `2-4-1`, `2-4-2`를 한 Beat로 묶는지
- player와 share가 각자 Beat인지
- cornersOf의 순서
- splitQuotes의 일반 케이스, 따옴표가 두 쌍인 케이스, 짝이 안 맞는 케이스
- skyFromAnswers가 빈 답을 건너뛰는지, 같은 입력에 같은 결과를 내는지
- photoPlan의 경계: more가 0, 2, 3, 7장일 때
- lightStyleFor

`yarn -s test src/features/radio/broadcast.test.ts`로 실패를 확인한 뒤 구현한다.

- [ ] **Step 2: 화면 구현**

Radio.tsx 상태는 아래 셋이다.
- `intro`: 공유 링크로 들어온 경우
- `live`: 한 줄 방송
- `done`: 코너 빛 화면

`replayCorner: number | null`이 있으면 그 코너의 Beat만 흐르고, 끝나면 `done`으로 돌아간다.

- `RadioSky`
  - 배경 그림은 고정 `filter: brightness(.38) saturate(.85)`로 한 번만 정한다.
  - 하늘의 빛은 `skyFromAnswers` 점에 작은 빛(`.j-star` 느낌)을 놓는다.
  - 8코너 동안에는 호박색 덮개(opacity .25)를 transition으로 깐다.
  - 끝인사 뒤에는 빛들이 위로 흘러 사라진다(transform/opacity).
- 한 줄 방송
  - 지금 Beat는 가운데에 둔다. 바로 앞 Beat는 위에 opacity .35로 둔다.
  - 넘길 때 지금 줄 요소의 가운데에서 하늘 점으로 `flyToSky`를 부른다. 도착 점은 `skyPointFor("radio-" + segment.id, 지금까지의 map)`이다.
  - 날아간 빛은 `lightStyleFor`에 따라 크기와 색을 바꿔 하늘에 남는다. warm은 1.6배에 따뜻한 색이고, dim은 opacity .35다.
  - 탭이 연달아 들어오면 이전 비행을 기다리지 않고 바로 넘어간다(빛은 각자 날아간다).
- 글자
  - 진행자 멘트: Gowun Batang 18px, `#f3e6c8`
  - quoted 조각: Nanum Myeongjo 700, `#f2c46b`
- 위쪽 막대
  - `Adieu FM 20.26`, `n / N · 코너이름`, ON AIR 배지를 둔다.
  - ON AIR 배지는 `live`일 때 깜빡이고, 끝인사 뒤에는 2초 transition으로 회색이 된다.
- 신청곡 Beat
  - 곡 제목을 크게 쓰고, 그 아래에 "▶ 듣기" 버튼을 둔다(높이 44px 이상, `stopPropagation`).
  - 누르면 아래쪽에 고정된 플레이어 도크(폭 100%, 높이 200px, `react-youtube`, autoplay)가 생기고 "닫기" 버튼이 붙는다.
  - 도크가 있으면 한 줄 영역의 아래 여백을 늘려 글이 가리지 않게 한다.
- 사진
  - `1-3` Beat에는 대표 사진 폴라로이드를 줄 아래에 붙인다.
  - `2-4` 목록 Beat의 각 항목 옆에는 scenes 사진을 작은 폴라로이드로 붙인다.
  - done 화면에는 pile을 살짝 겹친 더미로 놓는다.
- done 화면
  - 코너 빛을 가로로 줄 세우고, 각각 아래에 코너 이름을 둔다.
  - 이어서 폴라로이드 더미, "이 방송 친구에게 들려주기"(기존 share 로직 그대로)를 둔다. 그 옆에는 마지막 빛 하나가 은은히 깜빡인다.
  - 맨 아래에 "나도 사연 보내기"(`/`)를 둔다.
- intro
  - 꺼진 ON AIR, `Adieu FM 20.26`, "오늘 사연은 {name} 님이 보내 주셨어요", "방송 듣기" 버튼을 보여 준다.
  - 마운트할 때 `sessionStorage["adieuLive"] === record.publicId`이면 intro를 건너뛰고 그 값을 지운다(접근 실패는 무시).
- 안내 문구 "화면을 탭하면 다음 이야기로 넘어가요"는 세 번 넘긴 뒤 사라진다.
- 키보드: Space와 Enter로 넘긴다(버튼에 포커스가 있을 때는 제외).
- 동작 줄이기: 0.3초 교차 페이드만 쓰고, 빛은 제자리에 생기고, 깜빡임은 없앤다.
- 매 프레임 `filter`를 바꾸지 않는다. 화면이 가려지면 돌던 애니메이션은 브라우저에 맡긴다(rAF 루프를 새로 만들지 않는다).

- [ ] **Step 3: 확인**

Run: `npx tsc --noEmit && yarn -s test && yarn build`

dev 서버의 `/preview/radio`와 `/preview/radio?past=1`을 390×844 Playwright로 연다. 미리보기는 sessionStorage가 없으니 intro부터 시작한다. 아래를 확인하고 스크린샷을 남긴다.
- intro → 방송 듣기
- 1-3에서 대표 폴라로이드
- 2-4 목록 묶음
- 안부 이름 줄 뒤에 warm 빛과 3-6 dim 빛이 생김
- 신청곡 듣기 → 도크
- past=1일 때 8코너 호박색 덮개
- 끝인사 뒤 ON AIR 회색 → done 화면의 코너 빛과 더미
- 코너 빛 하나를 눌러 그 코너만 다시 흐르고 done으로 돌아옴

페이지 오류는 0이어야 한다. 동작 줄이기 모드로도 한 번 끝까지 넘긴다.

- [ ] **Step 4: Commit**

```bash
git add src/features/radio pages/river/finale
git commit -m "feat: 라디오를 밤하늘 한 줄 방송과 코너 빛으로"
```

---

### Task 11: 예전 화면 정리

**Files:**
- Delete: `src/components/unit/question/Question.tsx`, `Question1.tsx`, `Question2.tsx`, `Question3.tsx`, `Question4.tsx`, `Question5.tsx`, `Question6.tsx`, `Question_end.tsx`, `src/components/common/skip/SkipButton.tsx`
- Delete(사용처가 없을 때만): `src/components/unit/question/Question.styles.tsx`

- [ ] **Step 1: 사용처 확인 후 삭제**

Run: `grep -rn "unit/question/\|common/skip" pages src --include=*.ts --include=*.tsx | grep -v "^src/components/unit/question/"`
Expected: 출력 없음(새 화면이 예전 컴포넌트를 쓰지 않음)

```bash
git rm src/components/unit/question/Question.tsx src/components/unit/question/Question1.tsx src/components/unit/question/Question2.tsx src/components/unit/question/Question3.tsx src/components/unit/question/Question4.tsx src/components/unit/question/Question5.tsx src/components/unit/question/Question6.tsx src/components/unit/question/Question_end.tsx src/components/common/skip/SkipButton.tsx
grep -rln "Question.styles" pages src || git rm src/components/unit/question/Question.styles.tsx
```

- [ ] **Step 2: 확인**

Run: `npx tsc --noEmit && yarn -s test && yarn build`
Expected: 오류 없음, PASS, 빌드 성공

- [ ] **Step 3: Commit**

```bash
git commit -m "chore: 예전 질문 화면 컴포넌트 정리"
```

---

### Task 12: 전체 확인

**Files:** 없음(확인만)

- [ ] **Step 1: 자동 확인**

Run: `yarn -s test && npx tsc --noEmit && yarn build`
Expected: 모든 테스트 PASS(기존 79개 + 새 테스트), 타입 오류 없음, 빌드 성공

dev 서버에서:
- `node scripts/e2e-journal.mjs http://localhost:3000 full` → 모두 `ok`
- `node scripts/measure-firefly.mjs "http://localhost:3000/river/1?q=0"` → 종료 코드 0

- [ ] **Step 2: 동작 줄이기 확인**

macOS 시스템 설정 → 손쉬운 사용 → 디스플레이 → "동작 줄이기"를 켜고 `/river/1?q=0`을 연다.
Expected: 반딧불이 없고 질문이 0.3초 페이드로 나타난다. 남기면 글자가 페이드아웃되고 빛이 바로 생긴다.

- [ ] **Step 3: 실제 휴대폰 확인 체크리스트(운영자)**

미리보기 배포 후 아이폰 Safari와 갤럭시 Chrome에서 확인한다.
- 첫 화면 → 1장 표지 → 질문에 한글로 답하기(조합 중 반딧불이 따라오는지)
- 키보드가 올라올 때 답 칸이 가려지지 않는지
- 5장까지 넘어가는 동안 빛이 쌓이는지
- 사진 6장 이상 올리기
- 봉인 → 마지막 장면 → 라디오

---

## 추가 작업 (2026-12-21 오후, 설계 문서 4.7)

### Task 13: 이전으로

설계 문서 4.7 "이전으로"가 요구 사항이다.

**Files:**
- Modify: `src/features/journal/components/QuestionSheet.tsx`(`onPrev?: () => void` prop과 `← 이전` 버튼)
- Modify: `src/features/journal/ChapterPage.tsx`(prev 계산)
- Modify: `src/features/journal/PhotoPage.tsx`, `src/features/journal/SealPage.tsx`
- Modify: `src/features/journal/components/journal.module.css`
- Modify: `scripts/e2e-journal.mjs`

`progress.ts`에 순수 함수 `beforeQuestion(chapter, index): string | null`(앞 질문 href, 1장 첫 질문이면 null)을 추가하고 테스트를 단다. e2e에는 "2번 질문에서 이전 → 1번 질문에 남긴 답이 채워져 있음" 단계를 더한다.
커밋: `feat: 질문에서 이전으로 돌아가 답 고치기`

### Task 14: 라디오 배경음, 사진 크게 보기, 처음부터 다시 듣기

설계 문서 4.7의 세 항목이 요구 사항이다.

**Files:**
- Modify: `src/features/radio/Radio.tsx`, `src/features/radio/radio.module.css`
- Create: `src/features/radio/BackgroundSong.tsx`(숨긴 플레이어, 음소거, 막힘 감지), `src/features/radio/PhotoViewer.tsx`
- Modify: `src/features/radio/broadcast.ts`(대표+장면+더미 순서의 전체 사진 목록 함수와 테스트)

커밋: `feat: 라디오 배경음 자동 재생, 사진 크게 보기, 처음부터 다시 듣기`

### Task 15: 2024·2025 기록 함께 찾고 비교·보기

설계 문서 4.7 "이전 기록 비교와 보기"가 요구 사항이다. 서버(pastRecord, find API, submission, submit), 첫 화면, 저장 키 `olderPublicId`, collectSubmission, EndingSwitch, radioScript·scriptText(8코너 "2년 전" 줄), 라디오 끝 화면 버튼을 다룬다. 단위 테스트를 단다.
커밋: `feat: 2024·2025 기록을 이름으로 함께 찾아 비교하고 예전 결과 보기`

### Task 16: AI 한마디, DJ의 편지, 3년의 흐름

설계 문서 4.7 "AI 한마디와 편지"가 요구 사항이다. 모델은 오너 결정에 따른다. 서버 생성 함수(프롬프트, 검증, 시간 제한)와 테스트(가짜 complete 함수), submit 연결, 문서 `radioAi`, 라디오 끼워 넣기(코너 10 「DJ의 편지」)를 다룬다.
커밋: `feat: 봉인 때 AI가 코너 한마디와 DJ의 편지를 써 라디오에 넣기`
