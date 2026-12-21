import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import Finale from "../../../src/features/journal/finale/Finale";
import { useReducedMotion } from "../../../src/features/journal/ink/hooks";
import { PHOTO_CHAPTER } from "../../../src/features/journal/questions";
import { loadSky, SkyPoint } from "../../../src/features/journal/sky/skyStore";

export default function FinalePage() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [data, setData] = useState<{ name: string; points: SkyPoint[] } | null>(null);
  useEffect(() => {
    const map = loadSky(window.localStorage);
    setData({ name: localStorage.getItem("name") || "", points: Object.keys(map).map((k) => map[k]) });
  }, []);
  const publicId = typeof router.query.publicId === "string" ? router.query.publicId : "";
  const onEnd = useCallback(() => {
    if (!publicId) return;
    try {
      sessionStorage.setItem("adieuLive", publicId); // 라디오가 intro 없이 바로 첫 줄부터 시작하게
    } catch {
      // 저장 실패는 무시한다(라디오가 intro부터 보여 줄 뿐)
    }
    router.replace(`/river/ending_credit/${publicId}`);
  }, [publicId, router]);
  if (!data || !router.isReady) return <div style={{ height: "100dvh", background: "#070605" }} />;
  return <Finale image={PHOTO_CHAPTER.image} name={data.name} points={data.points} reduced={reduced} onEnd={onEnd} />;
}
