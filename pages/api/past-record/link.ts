import type { NextApiRequest, NextApiResponse } from "next";
import { adminDb } from "../../../src/server/firebaseAdmin";
import { checkPastRecord, toCandidate } from "../../../src/server/pastRecord";
import { getResponseByPublicId } from "../../../src/server/responses";

const NOT_FOUND = "작년 기록을 찾지 못했어요.";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }
  const name = typeof req.body?.name === "string" ? req.body.name : "";
  const publicId = typeof req.body?.publicId === "string" ? req.body.publicId.trim() : "";
  if (!name.trim() || !/^[a-z0-9]{4,32}$/i.test(publicId)) {
    return res.status(400).json({ ok: false, message: NOT_FOUND });
  }
  try {
    const found = await getResponseByPublicId(adminDb(), publicId);
    if (!found || !checkPastRecord(name, toCandidate(found.data))) {
      return res.status(404).json({ ok: false, message: NOT_FOUND });
    }
    return res.status(200).json({ ok: true, publicId });
  } catch (error) {
    console.error("past-record/link failed", error);
    return res.status(500).json({ ok: false, message: "잠시 후 다시 시도해 주세요." });
  }
}
