import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "../../../firebase";

export async function fetchResponseByPublicId(publicId: string): Promise<Record<string, unknown> | null> {
  const q = query(collection(db, "responses"), where("publicId", "==", publicId), limit(1));
  const snap = await getDocs(q);
  return snap.empty ? null : (snap.docs[0].data() as Record<string, unknown>);
}
