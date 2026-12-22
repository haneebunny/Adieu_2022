import { answerKeys, ARRAY_ANSWER_KEYS } from "./constants";
import { sanitizeRadioAi } from "./radioAi";
import { sanitizeVideos } from "./video";
import type { Answers, Photos, ReflectionRecord } from "./types";

export function asText(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return asList(v).join(", ");
  return "";
}

export function asList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(asText).filter((x) => x !== "");
  if (typeof v === "string") {
    const t = v.trim();
    if (t.startsWith("[")) {
      try {
        return asList(JSON.parse(t));
      } catch {
        // JSON이 아니면 문자열 하나로 취급한다
      }
    }
    return t ? [t] : [];
  }
  return [];
}

export function normalizeAnswers(raw: Record<string, unknown>): Answers {
  const out: Answers = {};
  for (const key of answerKeys()) {
    out[key] = ARRAY_ANSWER_KEYS.indexOf(key) >= 0 ? asList(raw[key]) : asText(raw[key]);
  }
  return out;
}

function asPhotos(v: unknown): Photos | null {
  if (!v || typeof v !== "object") return null;
  const p = v as { main?: unknown; more?: unknown };
  if (typeof p.main !== "string" || !Array.isArray(p.more)) return null;
  return { main: p.main, more: p.more.filter((x): x is string => typeof x === "string") };
}

const stringOrNull = (v: unknown) => (typeof v === "string" && v ? v : null);

export function toRecord(raw: Record<string, unknown>): ReflectionRecord {
  return {
    publicId: asText(raw.publicId),
    name: asText(raw.name),
    answers: normalizeAnswers(raw),
    reflectionYear: typeof raw.reflectionYear === "number" ? raw.reflectionYear : null,
    photos: asPhotos(raw.photos),
    songVideoId: stringOrNull(raw.songVideoId),
    previousPublicId: stringOrNull(raw.previousPublicId),
    olderPublicId: stringOrNull(raw.olderPublicId),
    radioAi: sanitizeRadioAi(raw.radioAi),
    videos: sanitizeVideos(raw.videos),
  };
}
