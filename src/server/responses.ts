import type { Firestore } from "firebase-admin/firestore";

export async function getResponseByPublicId(
  db: Firestore,
  publicId: string
): Promise<{ id: string; data: Record<string, any> } | null> {
  const snap = await db.collection("responses").where("publicId", "==", publicId).limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, data: doc.data() };
}
