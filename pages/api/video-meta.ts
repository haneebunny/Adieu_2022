import type { NextApiRequest, NextApiResponse } from "next";
import { isVideoId } from "../../src/features/record/video";
import { fetchVideoMeta } from "../../src/server/videoMeta";

/** 예전 기록(봉인 때 영상 정보가 없던 기록)의 라디오 카드가 제목·채널을 채울 때 부른다. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ message: "Method not allowed" });
  }
  const id = req.query.id;
  if (!isVideoId(id)) return res.status(400).json({ message: "Bad id" });
  const meta = await fetchVideoMeta(id, process.env.YOUTUBE_API_KEY);
  if (!meta) return res.status(404).json({ message: "Not found" });
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  return res.status(200).json({ title: meta.title, channel: meta.channel });
}
