import { isSameAnswer, overlap } from "./compareAnswers";
import { createRng } from "./rng";
import { comparisonLines, Corner, CORNERS, Ctx, ScriptLine, TextLine } from "./scriptText";
import { fill, Vars } from "./template";
import { asList, asText } from "../record/normalize";
import { cornerLines, type RadioAi } from "../record/radioAi";
import type { Answers, ReflectionRecord } from "../record/types";
import { extractYouTubeId, stripUrls, VIDEO_ANSWER_KEYS } from "../record/video";

/** 영상 답을 읽는 줄 아래에 붙는 카드. 제목·채널은 봉인 때 찾아 둔 것(없으면 화면이 따로 찾는다) */
export type SegmentVideo = { id: string; title?: string; channel?: string };

export type Segment =
  | { corner: number; id: string; kind: "line"; text: string; video?: SegmentVideo }
  | { corner: number; id: string; kind: "player"; title: string; videoId: string | null }
  | { corner: number; id: string; kind: "share" };

/** answer12·answer13의 유튜브 영상. 찾아 둔 정보는 같은 영상일 때만 쓴다. */
function answerVideos(record: ReflectionRecord): Record<string, SegmentVideo> {
  const out: Record<string, SegmentVideo> = {};
  VIDEO_ANSWER_KEYS.forEach((k) => {
    const id = extractYouTubeId(asText(record.answers[k]));
    if (!id) return;
    const meta = record.videos && record.videos[k];
    out[k] = meta && meta.id === id ? { id, title: meta.title, channel: meta.channel } : { id };
  });
  return out;
}

function buildVars(
  record: ReflectionRecord,
  past: Answers | null,
  older: Answers | null,
  videos: Record<string, SegmentVideo>
): Vars {
  const vars: Vars = { ...record.answers, name: record.name };
  // 링크는 소리 내어 읽지 않는다: 영상 제목 → 링크 뺀 답 → "이 영상". 링크가 없는 답은 손대지 않는다.
  VIDEO_ANSWER_KEYS.forEach((k) => {
    const raw = asText(record.answers[k]);
    const stripped = stripUrls(raw);
    const video = videos[k];
    if (stripped === raw && !video) return;
    vars[k] = (video && video.title) || stripped || "이 영상";
  });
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

function makeCtx(vars: Vars, hasPast: boolean, hasOlder: boolean, videos: Record<string, SegmentVideo>): Ctx {
  const text = (k: string) => asText(vars[k]);
  const list = (k: string) => asList(vars[k]);
  return {
    text,
    list,
    isEmpty: (k) => (Array.isArray(vars[k]) ? list(k).length === 0 : text(k) === ""),
    // 둘 다 영상 링크면 영상 아이디로 견준다(제목을 몰라 둘 다 "이 영상"이어도 다른 영상일 수 있다)
    same: (a, b) => (videos[a] && videos[b] ? videos[a].id === videos[b].id : isSameAnswer(text(a), text(b))),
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

const LIST_ITEM = /^(\d+-\d+)-\d+$/;
const listGroupOf = (s: Segment) => {
  const m = s.kind === "line" ? LIST_ITEM.exec(s.id) : null;
  return m ? m[1] : null;
};

/**
 * AI 줄을 한 코너에 끼운다. 대본 줄은 건드리지 않아 ai가 없으면 대본이 그대로다.
 * - 끼어드는 말(ai-note-{답 키}): 그 답을 처음 읽은 줄 바로 뒤. 목록이면 마지막 항목 뒤. 한 답에 한 번만.
 * - 한마디(ai-{n}-{i}): 코너의 마지막 text 줄 뒤(player·share보다 앞, 끝인사보다 앞).
 * - 흐름(ai-flow-i): 8코너 끝.
 */
function withAi(
  corner: number,
  segs: Segment[],
  ai: RadioAi | null,
  readsOf: Record<string, string[]>,
  noted: Record<string, boolean>
): Segment[] {
  if (!ai || segs.length === 0) return segs;
  const notes = ai.notes || {};
  const out: Segment[] = [];
  let pending: string[] = [];
  // 목록으로 읽는 답은 앞 소개 줄이 아니라 목록 마지막 항목 뒤에 붙인다
  const listKeys: string[] = [];
  segs.forEach((s) => {
    if (listGroupOf(s) !== null) listKeys.push(...(readsOf[s.id] || []));
  });
  segs.forEach((s, i) => {
    out.push(s);
    const group = listGroupOf(s);
    (readsOf[s.id] || []).forEach((k) => {
      if (group === null && listKeys.indexOf(k) >= 0) return;
      if (notes[k] && !noted[k] && pending.indexOf(k) < 0) pending.push(k);
    });
    if (group !== null && i + 1 < segs.length && listGroupOf(segs[i + 1]) === group) return;
    pending.forEach((k) => {
      noted[k] = true;
      out.push({ corner, id: `ai-note-${k}`, kind: "line", text: notes[k] });
    });
    pending = [];
  });
  const lines = cornerLines(ai.corners[String(corner)]);
  if (lines.length) {
    let at = -1;
    out.forEach((s, i) => {
      if (s.kind === "line" && s.id !== SIGN_OFF_ID) at = i;
    });
    if (at >= 0)
      out.splice(at + 1, 0, ...lines.map((text, i): Segment => ({ corner, id: `ai-${corner}-${i}`, kind: "line", text })));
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
  const videos = answerVideos(record);
  const vars = buildVars(record, past, older, videos);
  const ctx = makeCtx(vars, past !== null, older !== null, videos);
  const rng = createRng(seed);
  const ai = record.radioAi || null;
  /** 줄 id → 그 줄이 읽은 답 키. 끼어드는 말과 영상 카드 자리를 정한다 */
  const readsOf: Record<string, string[]> = {};
  const noted: Record<string, boolean> = {};

  const render = (corner: number, line: ScriptLine): Segment[] => {
    if (line.kind === "text") {
      if (line.when && !line.when(ctx)) return [];
      if (line.requires && line.requires.some((k) => ctx.isEmpty(k))) return [];
      const text = pickText(line, vars, rng);
      if (text === null) return [];
      const reads = line.reads || line.requires || [];
      readsOf[line.id] = reads;
      const seg: Segment = { corner, id: line.id, kind: "line", text };
      const videoKey = reads.filter((k) => videos[k])[0];
      if (videoKey) seg.video = { ...videos[videoKey] };
      return [seg];
    }
    if (line.kind === "list") {
      return ctx.list(line.listKey).slice(0, line.labels.length).map((item, i) => {
        readsOf[`${line.id}-${i}`] = [line.listKey];
        return { corner, id: `${line.id}-${i}`, kind: "line" as const, text: `${line.labels[i]}. "${item}"` };
      });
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
    out.push(...withAi(corner.id, renderCorner(corner), ai, readsOf, noted));
  }
  return out;
}
