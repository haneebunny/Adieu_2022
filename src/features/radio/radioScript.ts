import { isSameAnswer, overlap } from "./compareAnswers";
import { createRng } from "./rng";
import { comparisonLines, Corner, CORNERS, Ctx, ScriptLine, TextLine } from "./scriptText";
import { fill, Vars } from "./template";
import { asList, asText } from "../record/normalize";
import type { RadioAi } from "../record/radioAi";
import type { Answers, ReflectionRecord } from "../record/types";

export type Segment =
  | { corner: number; id: string; kind: "line"; text: string }
  | { corner: number; id: string; kind: "player"; title: string; videoId: string | null }
  | { corner: number; id: string; kind: "share" };

function buildVars(record: ReflectionRecord, past: Answers | null, older: Answers | null): Vars {
  const vars: Vars = { ...record.answers, name: record.name };
  if (past) {
    for (const key of Object.keys(past)) vars[`past.${key}`] = past[key];
    vars.overlap = overlap(asList(past.answer11), asList(record.answers.answer11));
  }
  if (older) {
    for (const key of Object.keys(older)) vars[`older.${key}`] = older[key];
  }
  vars.hobby = asText(record.answers.answer22) || asText(record.answers.answer21);
  return vars;
}

function makeCtx(vars: Vars, hasPast: boolean, hasOlder: boolean): Ctx {
  const text = (k: string) => asText(vars[k]);
  const list = (k: string) => asList(vars[k]);
  return {
    text,
    list,
    isEmpty: (k) => (Array.isArray(vars[k]) ? list(k).length === 0 : text(k) === ""),
    same: (a, b) => isSameAnswer(text(a), text(b)),
    hasPast,
    hasOlder,
  };
}

function pickText(line: TextLine, vars: Vars, rng: () => number): string | null {
  const order = line.variants.map((_, i) => i);
  if (order.length > 1 && rng() >= 0.5) order.reverse();
  for (const i of order) {
    const text = fill(line.variants[i], vars);
    if (text !== null) return text;
  }
  return line.fallback ? fill(line.fallback, vars) : null;
}

/** 「DJ의 편지」 코너 번호. 9코너(2027 예보) 바로 앞에 끼운다. */
export const LETTER_CORNER = 10;
/** 9코너 끝인사. AI 한마디는 이 줄 앞에 넣어 끝인사가 마지막 줄로 남게 한다. */
const SIGN_OFF_ID = "9-8";

/**
 * AI 줄을 한 코너에 끼운다. 한마디(ai-{n})는 코너의 마지막 text 줄 뒤(player·share보다 앞),
 * 흐름(ai-flow-i)은 8코너 끝. 대본 줄은 건드리지 않아 ai가 없으면 대본이 그대로다.
 */
function withAi(corner: number, segs: Segment[], ai: RadioAi | null): Segment[] {
  if (!ai || segs.length === 0) return segs;
  const out = segs.slice();
  const line = ai.corners[String(corner)];
  if (line) {
    let at = -1;
    out.forEach((s, i) => {
      if (s.kind === "line" && s.id !== SIGN_OFF_ID) at = i;
    });
    if (at >= 0) out.splice(at + 1, 0, { corner, id: `ai-${corner}`, kind: "line", text: line });
  }
  if (corner === 8) {
    ai.flow.forEach((text, i) => out.push({ corner, id: `ai-flow-${i}`, kind: "line", text }));
  }
  return out;
}

/** past: 2025(1년 전) 답, older: 2024(2년 전) 답. 없으면 null. AI 문장은 record.radioAi에서 읽는다. */
export function buildRadioScript(
  record: ReflectionRecord,
  past: Answers | null,
  older: Answers | null,
  seed: string
): Segment[] {
  const vars = buildVars(record, past, older);
  const ctx = makeCtx(vars, past !== null, older !== null);
  const rng = createRng(seed);
  const ai = record.radioAi || null;

  const render = (corner: number, line: ScriptLine): Segment[] => {
    if (line.kind === "text") {
      if (line.when && !line.when(ctx)) return [];
      if (line.requires && line.requires.some((k) => ctx.isEmpty(k))) return [];
      const text = pickText(line, vars, rng);
      return text === null ? [] : [{ corner, id: line.id, kind: "line", text }];
    }
    if (line.kind === "list") {
      return ctx.list(line.listKey).slice(0, line.labels.length).map((item, i) => ({
        corner,
        id: `${line.id}-${i}`,
        kind: "line" as const,
        text: `${line.labels[i]}. "${item}"`,
      }));
    }
    if (line.kind === "player") {
      const title = ctx.text("answer10") || ctx.list("answer11")[0] || "";
      return title ? [{ corner, id: line.id, kind: "player", title, videoId: record.songVideoId }] : [];
    }
    if (line.kind === "share") return [{ corner, id: line.id, kind: "share" }];
    return comparisonLines(ctx).flatMap((l) => render(corner, l));
  };

  const renderCorner = (corner: Corner): Segment[] => {
    if (corner.when && !corner.when(ctx)) return [];
    if (corner.contentKeys && corner.contentKeys.every((k) => ctx.isEmpty(k))) {
      if (!corner.emptyText) return [];
      const text = fill(corner.emptyText, vars) || corner.emptyText;
      return [{ corner: corner.id, id: `${corner.id}-empty`, kind: "line", text }];
    }
    if (corner.lines.some((l) => l.kind === "compare")) {
      const compared = comparisonLines(ctx).flatMap((l) => render(corner.id, l));
      if (compared.length === 0) return [];
    }
    return corner.lines.flatMap((line) => render(corner.id, line));
  };

  const out: Segment[] = [];
  for (const corner of CORNERS) {
    if (corner.id === 9 && ai) {
      ai.letter.forEach((text, i) => out.push({ corner: LETTER_CORNER, id: `ai-letter-${i}`, kind: "line", text }));
    }
    out.push(...withAi(corner.id, renderCorner(corner), ai));
  }
  return out;
}
