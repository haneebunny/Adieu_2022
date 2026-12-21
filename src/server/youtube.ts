const defaultFetch: typeof fetch = (input, init) => fetch(input, init);

export async function searchYouTubeVideoId(
  keyword: string,
  apiKey: string | undefined,
  fetchImpl: typeof fetch = defaultFetch
): Promise<string | null> {
  const q = (keyword || "").trim();
  if (!q || !apiKey) return null;
  try {
    const params = new URLSearchParams({ part: "snippet", q, type: "video", maxResults: "1", key: apiKey });
    const res = await fetchImpl(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`, {
      signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? (AbortSignal as any).timeout(5000) : undefined,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const items: Array<{ id?: { videoId?: string } }> = (json && json.items) || [];
    const hit = items.find((i) => i.id && i.id.videoId);
    return hit && hit.id ? hit.id.videoId || null : null;
  } catch {
    return null;
  }
}
