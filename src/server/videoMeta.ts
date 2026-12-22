import { asText } from "../features/record/normalize";
import { extractYouTubeId, sanitizeVideoMeta, VIDEO_ANSWER_KEYS, VideoMeta } from "../features/record/video";
import type { Answers } from "../features/record/types";

const defaultFetch: typeof fetch = (input, init) => fetch(input, init);

/** 요청 하나당 시간 제한 */
export const VIDEO_META_TIMEOUT_MS = 4000;

async function getJson(url: string, fetchImpl: typeof fetch, timeoutMs: number): Promise<any | null> {
  const controller = typeof AbortController === "undefined" ? null : new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        if (controller) controller.abort();
        resolve(null);
      }, timeoutMs);
    });
    const call = Promise.resolve()
      .then(() => fetchImpl(url, { signal: controller ? controller.signal : undefined }))
      .then((res) => (res && res.ok ? res.json() : null))
      .catch((): null => null);
    return await Promise.race([call, timeout]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * 제목·채널은 키 없이 oEmbed로 찾는다. apiKey가 있으면 Data API로 설명(링크 뺀 400자)도 붙인다.
 * 둘은 동시에 부르고, 각각 4초에 끊는다. 절대 throw하지 않고, 제목을 못 찾으면 null.
 */
export async function fetchVideoMeta(
  id: string,
  apiKey?: string,
  fetchImpl: typeof fetch = defaultFetch,
  timeoutMs: number = VIDEO_META_TIMEOUT_MS
): Promise<VideoMeta | null> {
  try {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || "")) return null;
    const watch = `https://www.youtube.com/watch?v=${id}`;
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watch)}&format=json`;
    const apiUrl = apiKey
      ? `https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: "snippet", id, key: apiKey }).toString()}`
      : "";
    const [oembed, api] = await Promise.all([
      getJson(oembedUrl, fetchImpl, timeoutMs),
      apiUrl ? getJson(apiUrl, fetchImpl, timeoutMs) : Promise.resolve(null),
    ]);
    const item = api && Array.isArray(api.items) ? api.items.find((x: any) => x && x.id === id) || api.items[0] : null;
    const snippet = (item && item.snippet) || {};
    return sanitizeVideoMeta({
      id,
      title: (oembed && oembed.title) || snippet.title,
      channel: (oembed && oembed.author_name) || snippet.channelTitle,
      description: snippet.description,
    });
  } catch {
    return null;
  }
}

/** answer12·answer13에 유튜브 링크가 있으면 정보를 찾는다. 같은 영상은 한 번만 부른다. 없으면 빈 객체. */
export async function lookupAnswerVideos(
  answers: Answers,
  apiKey: string | undefined,
  fetchImpl: typeof fetch = defaultFetch
): Promise<Record<string, VideoMeta>> {
  try {
    const byKey: Array<[string, string]> = [];
    VIDEO_ANSWER_KEYS.forEach((k) => {
      const id = extractYouTubeId(asText(answers && answers[k]));
      if (id) byKey.push([k, id]);
    });
    const ids = byKey.map(([, id]) => id).filter((id, i, all) => all.indexOf(id) === i);
    const metas = await Promise.all(ids.map((id) => fetchVideoMeta(id, apiKey, fetchImpl)));
    const out: Record<string, VideoMeta> = {};
    byKey.forEach(([k, id]) => {
      const meta = metas[ids.indexOf(id)];
      if (meta) out[k] = meta;
    });
    return out;
  } catch {
    return {};
  }
}
