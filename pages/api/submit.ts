import type { NextApiRequest, NextApiResponse } from "next";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "../../src/server/firebaseAdmin";
import { normalizeAnswers } from "../../src/features/record/normalize";
import type { Answers } from "../../src/features/record/types";
import { makeOpenAiComplete, makeOpenAiJson } from "../../src/server/openai";
import { checkOlderRecord, checkPastRecord, toCandidate } from "../../src/server/pastRecord";
import { createPublicId } from "../../src/server/publicId";
import { generateRadioAi } from "../../src/server/radioAi";
import { getResponseByPublicId } from "../../src/server/responses";
import { hashSecret } from "../../src/server/secret";
import { buildResponseDoc, idInput, songKeyword, validateSubmission } from "../../src/server/submission";
import { lookupAnswerVideos } from "../../src/server/videoMeta";
import { searchYouTubeVideoId } from "../../src/server/youtube";

const ALREADY_EXISTS = 6;

/**
 * Vercel 함수 시간 제한. 영상 정보(최대 4초) 뒤에 AI 문장(최대 25초)이 돌고,
 * 그동안 아이디·신청곡 검색이 함께 돈다. 합쳐도 30초 남짓이다.
 */
export const config = { maxDuration: 60 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ message: "Method not allowed" });
  }
  const checked = validateSubmission(req.body);
  if (checked.ok === false) return res.status(400).json({ message: checked.message });
  const s = checked.value;

  try {
    const db = adminDb();
    const responseRef = db.collection("responses").doc(`draft-${s.draftId}`);
    const existing = await responseRef.get();
    if (existing.exists) return res.status(200).json({ publicId: existing.get("publicId"), existing: true });

    let previousPublicId: string | null = null;
    let pastAnswers: Answers | null = null;
    if (s.previousPublicId) {
      const found = await getResponseByPublicId(db, s.previousPublicId);
      if (found && checkPastRecord(s.name, toCandidate(found.data))) {
        previousPublicId = s.previousPublicId;
        pastAnswers = normalizeAnswers(found.data);
      }
    }
    let olderPublicId: string | null = null;
    let olderAnswers: Answers | null = null;
    if (s.olderPublicId) {
      const found = await getResponseByPublicId(db, s.olderPublicId);
      if (found && checkOlderRecord(s.name, found.data)) {
        olderPublicId = s.olderPublicId;
        olderAnswers = normalizeAnswers(found.data);
      }
    }

    // 영상 정보는 아이디·신청곡 검색과 함께 먼저 찾고, AI 문장은 영상 정보를 받은 뒤 돈다.
    // 어느 쪽이 실패하거나 키가 없어도 null(빈 값)이고 봉인은 그대로 된다.
    const aiComplete = makeOpenAiJson(process.env.OPENAI_API_KEY);
    const videosTask = lookupAnswerVideos(s.answers, process.env.YOUTUBE_API_KEY).catch(() => ({}));
    const [publicId, songVideoId, videos, radioAi] = await Promise.all([
      createPublicId(idInput(s), {
        complete: makeOpenAiComplete(process.env.OPENAI_API_KEY),
        isTaken: async (id) => (await getResponseByPublicId(db, id)) !== null,
      }),
      searchYouTubeVideoId(songKeyword(s.answers), process.env.YOUTUBE_API_KEY),
      videosTask,
      aiComplete
        ? videosTask
            .then((found) =>
              generateRadioAi(
                { name: s.name, answers: s.answers, past: pastAnswers, older: olderAnswers, videos: found },
                aiComplete
              )
            )
            .catch(() => null)
        : Promise.resolve(null),
    ]);
    const secret = await hashSecret(s.secret);

    const batch = db.batch();
    batch.create(
      responseRef,
      buildResponseDoc(s, {
        publicId,
        songVideoId,
        previousPublicId,
        olderPublicId,
        radioAi,
        videos,
        createdAt: FieldValue.serverTimestamp(),
      })
    );
    batch.create(db.collection("recordSecrets").doc(publicId), { ...secret, createdAt: FieldValue.serverTimestamp() });
    try {
      await batch.commit();
    } catch (error: any) {
      if (error && error.code === ALREADY_EXISTS) {
        const again = await responseRef.get();
        if (again.exists) return res.status(200).json({ publicId: again.get("publicId"), existing: true });
      }
      throw error;
    }
    return res.status(200).json({ publicId });
  } catch (error) {
    console.error("submit failed", error);
    return res.status(500).json({ message: "저장 중 문제가 생겼어요. 잠시 후 다시 보내 주세요." });
  }
}
