import type { NextApiRequest, NextApiResponse } from "next";
import { adminDb } from "../../../src/server/firebaseAdmin";
import { PAST_WINDOW_FROM, PAST_WINDOW_TO, pickPastRecord } from "../../../src/server/pastRecord";

const NOT_FOUND = "이 이름으로 된 작년 기록이 없어요.";

function kstDate(d: Date): string {
  return new Date(d.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 40) {
    return res.status(400).json({ ok: false, message: NOT_FOUND });
  }
  try {
    const snap = await adminDb()
      .collection("responses")
      .where("createdAt", ">=", PAST_WINDOW_FROM)
      .where("createdAt", "<", PAST_WINDOW_TO)
      .get();
    const rows = snap.docs.map((doc) => {
      const data = doc.data();
      return { publicId: data.publicId, data };
    });
    const picked = pickPastRecord(name, rows);
    if (!picked) return res.status(404).json({ ok: false, message: NOT_FOUND });
    return res.status(200).json({ ok: true, publicId: picked.publicId, date: kstDate(picked.createdAt) });
  } catch (error) {
    console.error("past-record/find failed", error);
    return res.status(500).json({ ok: false, message: "잠시 후 다시 시도해 주세요." });
  }
}
