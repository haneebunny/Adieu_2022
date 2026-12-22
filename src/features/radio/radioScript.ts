import { isSameAnswer, overlap } from "./compareAnswers";
import { createRng } from "./rng";
import { comparisonLines, Corner, CORNERS, Ctx, LEARN, ScriptLine, TextLine, THANKS } from "./scriptText";
import { fill, Vars } from "./template";
import { asList, asText } from "../record/normalize";
import { isNonAnswer } from "../record/nonAnswer";
import { cornerLines, type RadioAi } from "../record/radioAi";
import type { Answers, ReflectionRecord } from "../record/types";
import { extractYouTubeId, stripUrls, VIDEO_ANSWER_KEYS } from "../record/video";

/** 영상 답을 읽는 줄 아래에 붙는 카드. 제목·채널은 봉인 때 찾아 둔 것(없으면 화면이 따로 찾는다) */
export type SegmentVideo = { id: string; title?: string; channel?: string };

/** 차트 한 칸(「고마운 사람 차트」). text는 같은 내용을 한 줄로 적은 것 */
export type SegmentRank = { n: number; name: string; aside?: string };

export type Segment =
  | {
      corner: number;
      id: string;
      kind: "line";
      text: string;
      video?: SegmentVideo;
      /** 목록 답(2개 이상)은 문장에 잇지 않고 줄 아래 세로로 보여 준다 */
      items?: string[];
      rank?: SegmentRank;
      /** 줄 전체가 청취자의 말이다(text는 "…"로 감싼 그대로). 속에 따옴표가 있어도 통째로 금색으로 */
      quoted?: boolean;
    }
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

/** "없는 것 같아" 같은 답은 빈 답으로, 목록이면 그런 항목만 뺀다. */
function withoutNonAnswers(answers: Answers): Answers {
  const out: Answers = {};
  Object.keys(answers).forEach((k) => {
    const v = answers[k];
    out[k] = Array.isArray(v) ? v.filter((x) => !isNonAnswer(x)) : isNonAnswer(v) ? "" : v;
  });
  return out;
}

function buildVars(
  record: ReflectionRecord,
  pastRaw: Answers | null,
  olderRaw: Answers | null,
  videos: Record<string, SegmentVideo>
): Vars {
  const answers = withoutNonAnswers(record.answers);
  const past = pastRaw && withoutNonAnswers(pastRaw);
  const older = olderRaw && withoutNonAnswers(olderRaw);
  const vars: Vars = { ...answers, name: record.name };
  // 링크는 소리 내어 읽지 않는다: 영상 제목 → 링크 뺀 답 → "이 영상". 링크가 없는 답은 손대지 않는다.
  VIDEO_ANSWER_KEYS.forEach((k) => {
    const raw = asText(answers[k]);
    const stripped = stripUrls(raw);
    const video = videos[k];
    if (stripped === raw && !video) return;
    vars[k] = (video && video.title) || stripped || "이 영상";
  });
  if (past) {
    for (const key of Object.keys(past)) vars[`past.${key}`] = past[key];
    vars.overlap = overlap(asList(past.answer11), asList(answers.answer11));
  }
  if (older) {
    for (const key of Object.keys(older)) vars[`older.${key}`] = older[key];
  }
  vars.hobby = asText(answers.answer22) || asText(answers.answer21);
  return vars;
}

function makeCtx(
  vars: Vars,
  hasPast: boolean,
  hasOlder: boolean,
  videos: Record<string, SegmentVideo>,
  answers: Answers
): Ctx {
  const text = (k: string) => asText(vars[k]);
  const list = (k: string) => asList(vars[k]);
  return {
    text,
    list,
    isEmpty: (k) => (Array.isArray(vars[k]) ? list(k).length === 0 : text(k) === ""),
    // 둘 다 영상 링크면 영상 아이디로 견준다(제목을 몰라 둘 다 "이 영상"이어도 다른 영상일 수 있다)
    same: (a, b) => (videos[a] && videos[b] ? videos[a].id === videos[b].id : isSameAnswer(text(a), text(b))),
    saidNone: (k) => !Array.isArray(answers[k]) && isNonAnswer(answers[k]),
    hasPast,
    hasOlder,
  };
}

function pickText(line: TextLine, vars: Vars, rng: () => number, variants: string[] = line.variants): string | null {
  const order = variants.map((_, i) => i);
  if (order.length > 1 && rng() >= 0.5) order.reverse();
  for (const i of order) {
    const text = fill(variants[i], vars);
    if (text !== null) return text;
  }
  return line.fallback ? fill(line.fallback, vars) : null;
}

const pickOne = (list: string[], rng: () => number) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

/**
 * 「고마운 사람 차트」. 이름이 하나면 한 줄, 둘 이상이면 소개 → 아래 순위부터 한 칸씩 → 뜸 → 1위 → 맺음.
 * 순위 옆 짧은 말은 1위가 아닌 칸 2~3개(칸이 적으면 그만큼)에만 붙인다.
 */
function rankLines(corner: number, id: string, names: string[], vars: Vars, rng: () => number): Segment[] {
  const top = names.slice(0, 5);
  if (top.length === 0) return [];
  const line = (sid: string, text: string | null, extra: Partial<Extract<Segment, { kind: "line" }>> = {}): Segment[] =>
    text ? [{ corner, id: sid, kind: "line", text, ...extra }] : [];
  if (top.length === 1) {
    return line(id, pickText({ kind: "text", id, variants: THANKS.single }, vars, rng));
  }
  const n = top.length;
  const lower = Array.from({ length: n - 1 }, (_, i) => n - i); // n, n-1, …, 2
  const asideCount = lower.length <= 2 ? lower.length : rng() < 0.5 ? 2 : 3;
  const pool = lower.slice();
  const withAside: number[] = [];
  while (withAside.length < asideCount && pool.length) withAside.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const usedAny: string[] = [];
  const asideFor = (r: number): string | undefined => {
    if (withAside.indexOf(r) < 0) return undefined;
    const own = THANKS.asides[String(r)];
    if (own) return pickOne(own, rng);
    const left = THANKS.asides.any.filter((x) => usedAny.indexOf(x) < 0);
    const pick = pickOne(left.length ? left : THANKS.asides.any, rng);
    usedAny.push(pick);
    return pick;
  };
  const withCount = { ...vars, count: String(n) };
  const out: Segment[] = line(`${id}-intro`, pickText({ kind: "text", id, variants: THANKS.intro }, withCount, rng));
  lower.forEach((r) => {
    const name = top[r - 1];
    const aside = asideFor(r);
    out.push(...line(`${id}-rank-${r}`, `${r}위, "${name}".${aside ? ` ${aside}` : ""}`, { rank: aside ? { n: r, name, aside } : { n: r, name } }));
  });
  out.push(...line(`${id}-drumroll`, pickText({ kind: "text", id, variants: THANKS.drumroll }, vars, rng)));
  const cheer = pickText({ kind: "text", id, variants: THANKS.first }, vars, rng) || undefined;
  out.push(...line(`${id}-rank-1`, `1위, "${top[0]}".${cheer ? ` ${cheer}` : ""}`, { rank: { n: 1, name: top[0], aside: cheer } }));
  out.push(...line(`${id}-outro`, pickText({ kind: "text", id, variants: THANKS.outro }, vars, rng)));
  return out;
}

/** 「DJ의 편지」 코너 번호. 9코너(2027 예보) 바로 앞에 끼운다. */
export const LETTER_CORNER = 10;
/** 9코너 끝인사. AI 한마디는 이 줄 앞에 넣어 끝인사가 마지막 줄로 남게 한다. */
const SIGN_OFF_ID = "9-8";
/** 끝인사 바로 앞의 「올해 알게 된 것」. AI 한마디는 이 묶음보다도 앞에 온다. */
const isLearnLine = (id: string) => /^9-learn(?:-|$)/.test(id);

export const READ_ALOUD_MAX = 90;
export const READ_ALOUD_MAX_CHUNKS = 8;

/** 길이 max를 넘는 조각을 띄어쓰기에서(없으면 글자에서) 자른다. */
function splitLong(piece: string, max: number): string[] {
  const out: string[] = [];
  let cur = "";
  piece.split(" ").forEach((word) => {
    const chars = Array.from(word);
    if (chars.length > max) {
      if (cur) out.push(cur);
      cur = "";
      for (let i = 0; i < chars.length; i += max) out.push(chars.slice(i, i + max).join(""));
      const last = out.pop() as string;
      cur = last;
      return;
    }
    const next = cur ? `${cur} ${word}` : word;
    if (Array.from(next).length > max) {
      out.push(cur);
      cur = word;
    } else cur = next;
  });
  if (cur) out.push(cur);
  return out;
}

function chunkWith(text: string, max: number, maxSentences: number): string[] {
  const len = (s: string) => Array.from(s).length;
  // 줄바꿈과 문장 끝(. ! ? …, 뒤따르는 닫는 따옴표·괄호 포함)에서 나눈다
  const sentences: string[] = [];
  text.split(/\n+/).forEach((para) => {
    const found = para.match(/[^.!?…]+(?:[.!?…]+["'」』)\]]*|$)|[.!?…]+["'」』)\]]*/g) || [];
    found.forEach((x) => {
      const t = x.replace(/\s+/g, " ").trim();
      if (t) sentences.push(...splitLong(t, max));
    });
  });
  // 1~2문장씩 묶고, 아주 짧은 조각은 앞 조각에 붙인다
  const chunks: Array<{ text: string; count: number }> = [];
  sentences.forEach((s) => {
    const prev = chunks[chunks.length - 1];
    const tiny = len(s) < 14 || (prev && len(prev.text) < 14);
    if (prev && len(`${prev.text} ${s}`) <= max && (prev.count < maxSentences || tiny)) {
      prev.text = `${prev.text} ${s}`;
      prev.count++;
    } else chunks.push({ text: s, count: 1 });
  });
  return chunks.map((c) => c.text);
}

/**
 * 긴 답을 1~2문장, 90자 이하 조각으로 나눈다. 다시 이으면(공백 정리) 원래 글과 같다.
 * 조각이 8개를 넘을 만큼 길면 글을 버리지 않고 조각 길이를 늘린다.
 */
export function readAloudChunks(text: string): string[] {
  const t = (text || "").replace(/\r/g, "").trim();
  if (!t) return [];
  // 1~2문장씩 → 90자까지 문장을 더 묶기 → 조각 길이를 30자씩 늘리기
  const first = chunkWith(t, READ_ALOUD_MAX, 2);
  if (first.length <= READ_ALOUD_MAX_CHUNKS) return first;
  for (let max = READ_ALOUD_MAX; ; max += 30) {
    const chunks = chunkWith(t, max, Infinity);
    if (chunks.length <= READ_ALOUD_MAX_CHUNKS || max > 4000) return chunks;
  }
}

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
      if (s.kind === "line" && s.id !== SIGN_OFF_ID && !isLearnLine(s.id)) at = i;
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
  const ctx = makeCtx(vars, past !== null, older !== null, videos, record.answers);
  const rng = createRng(seed);
  const ai = record.radioAi || null;
  /** 줄 id → 그 줄이 읽은 답 키. 끼어드는 말과 영상 카드 자리를 정한다 */
  const readsOf: Record<string, string[]> = {};
  const noted: Record<string, boolean> = {};

  const render = (corner: number, line: ScriptLine): Segment[] => {
    if (line.kind === "text") {
      if (line.when && !line.when(ctx)) return [];
      if (line.requires && line.requires.some((k) => ctx.isEmpty(k))) return [];
      const items = line.itemsKey && line.listVariants ? ctx.list(line.itemsKey) : [];
      const asItems = items.length >= 2;
      const text = pickText(line, vars, rng, asItems ? line.listVariants : line.variants);
      if (text === null) return [];
      const reads = line.reads || line.requires || [];
      readsOf[line.id] = reads;
      const seg: Segment = { corner, id: line.id, kind: "line", text };
      if (asItems) seg.items = items;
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
    if (line.kind === "rank") {
      const segs = rankLines(corner, line.id, ctx.list(line.listKey), vars, rng);
      // 끼어드는 말은 1위(또는 한 줄) 뒤에
      const anchor = segs.filter((x) => x.id === line.id || x.id === `${line.id}-rank-1`)[0];
      if (anchor) readsOf[anchor.id] = [line.listKey];
      return segs;
    }
    if (line.kind === "readAloud") {
      const chunks = readAloudChunks(ctx.text(line.key));
      if (chunks.length === 0) return [];
      const lead = fill(LEARN.lead, vars);
      return [
        ...(lead ? [{ corner, id: `${line.id}-lead`, kind: "line" as const, text: lead }] : []),
        ...chunks.map((chunk, i) => ({ corner, id: `${line.id}-${i}`, kind: "line" as const, text: `"${chunk}"`, quoted: true })),
        { corner, id: `${line.id}-close`, kind: "line" as const, text: LEARN.close },
      ];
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
