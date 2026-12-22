/** 답에 붙은 유튜브 링크. 서버(봉인 때 정보 찾기)와 화면(라디오 카드)이 같이 쓴다. */
export type VideoMeta = { id: string; title: string; channel: string; description?: string };

/** 영상 정보를 찾아 두는 답. 12: 올해 가장 좋았던 영상, 13: 가장 큰 영향을 준 영상 */
export const VIDEO_ANSWER_KEYS = ["answer12", "answer13"];

export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
export const isVideoId = (v: unknown): v is string => typeof v === "string" && VIDEO_ID.test(v);

const URL_RE = /https?:\/\/\S+|(?:^|\s)(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/\S+/gi;
const ID_AT_START = /^([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

function idFromUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const path = url.pathname;
  if (host === "youtu.be") {
    const m = ID_AT_START.exec(path.slice(1));
    return m ? m[1] : null;
  }
  if (host !== "youtube.com" && host !== "youtube-nocookie.com") return null;
  if (path === "/watch") {
    const v = url.searchParams.get("v");
    return isVideoId(v) ? v : null;
  }
  const m = /^\/(?:shorts|live|embed|v)\/([^/?#]+)/.exec(path);
  if (!m) return null;
  const id = ID_AT_START.exec(m[1]);
  return id ? id[1] : null;
}

/** 글 안의 첫 유튜브 영상 아이디. 없으면 null. */
export function extractYouTubeId(text: unknown): string | null {
  if (typeof text !== "string" || !text) return null;
  // 앞 글자를 경계로 잡는다(뒤돌아보기 정규식은 오래된 iOS Safari가 못 읽는다)
  const re = /(?:^|[^A-Za-z0-9.\-])((?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\/\S+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const id = idFromUrl(m[1].replace(/[)\]}>"'.,!?]+$/, ""));
    if (id) return id;
  }
  return null;
}

/** 링크를 모두 지우고 공백을 한 칸으로 줄인다. 링크가 없으면 손대지 않는다. */
export function stripUrls(text: string): string {
  if (typeof text !== "string") return "";
  URL_RE.lastIndex = 0;
  if (!URL_RE.test(text)) return text;
  URL_RE.lastIndex = 0;
  return text.replace(URL_RE, " ").replace(/\s+/g, " ").trim();
}

const clip = (v: unknown, max: number): string => {
  if (typeof v !== "string") return "";
  const t = stripUrls(v).replace(/\s+/g, " ").trim();
  const chars = Array.from(t);
  return chars.length <= max ? t : chars.slice(0, max - 1).join("").trim() + "…";
};

export const VIDEO_TITLE_MAX = 160;
export const VIDEO_CHANNEL_MAX = 80;
export const VIDEO_DESCRIPTION_MAX = 400;

/** 한 영상 정보를 검사한다. 아이디나 제목이 없으면 null. */
export function sanitizeVideoMeta(value: unknown): VideoMeta | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!isVideoId(v.id)) return null;
  const title = clip(v.title, VIDEO_TITLE_MAX);
  if (!title) return null;
  const out: VideoMeta = { id: v.id, title, channel: clip(v.channel, VIDEO_CHANNEL_MAX) };
  const description = clip(v.description, VIDEO_DESCRIPTION_MAX);
  if (description) out.description = description;
  return out;
}

/** `{ answer12: VideoMeta, answer13: VideoMeta }` 모양만 남긴다. 아무것도 없으면 null. */
export function sanitizeVideos(value: unknown): Record<string, VideoMeta> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const out: Record<string, VideoMeta> = {};
  VIDEO_ANSWER_KEYS.forEach((k) => {
    const meta = sanitizeVideoMeta(raw[k]);
    if (meta) out[k] = meta;
  });
  return Object.keys(out).length ? out : null;
}
