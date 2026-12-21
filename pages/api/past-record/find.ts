import type { NextApiRequest, NextApiResponse } from "next";
import { adminDb } from "../../../src/server/firebaseAdmin";
import { foundList, OLDER_YEAR, PAST_WINDOW_FROM, PAST_WINDOW_TO, pickPastRecords } from "../../../src/server/pastRecord";

const NOT_FOUND = "이 이름으로 된 작년 기록이 없어요.";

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
    const responses = adminDb().collection("responses");
    const [recent, older] = await Promise.all([
      responses.where("createdAt", ">=", PAST_WINDOW_FROM).where("createdAt", "<", PAST_WINDOW_TO).get(),
      responses.where("year", "==", OLDER_YEAR).get(),
    ]);
    const rows = recent.docs.concat(older.docs).map((doc) => {
      const data = doc.data();
      return { publicId: data.publicId, data };
    });
    const found = foundList(pickPastRecords(name, rows));
    if (found.length === 0) return res.status(404).json({ ok: false, message: NOT_FOUND });
    return res.status(200).json({ ok: true, found });
  } catch (error) {
    console.error("past-record/find failed", error);
    return res.status(500).json({ ok: false, message: "잠시 후 다시 시도해 주세요." });
  }
}
