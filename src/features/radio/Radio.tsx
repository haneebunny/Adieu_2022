import { useEffect, useMemo, useState } from "react";
import YouTube from "react-youtube";
import { buildRadioScript, Segment } from "./radioScript";
import { CORNER_TITLES } from "./scriptText";
import type { Answers, ReflectionRecord } from "../record/types";

type Props = { record: ReflectionRecord; past: Answers | null };

export default function Radio({ record, past }: Props) {
  const segments = useMemo(() => buildRadioScript(record, past, record.publicId), [record, past]);
  const photos = useMemo(
    () => [record.photos?.main, ...(record.photos?.more || [])].filter((p): p is string => !!p),
    [record.photos]
  );
  const [shown, setShown] = useState(1);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const finished = shown >= segments.length;

  useEffect(() => {
    if (photos.length < 2 || finished) return;
    const timer = setInterval(() => setPhotoIndex((i) => (i + 1) % photos.length), 4000);
    return () => clearInterval(timer);
  }, [photos.length, finished]);

  useEffect(() => {
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }, [shown]);

  const advance = () => {
    if (!finished) setShown((n) => n + 1);
  };

  const share = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: "Adieu FM", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // 사용자가 공유를 취소한 경우
    }
  };

  const renderSegment = (seg: Segment) => {
    if (seg.kind === "line") return <p className="animate-fadeIn leading-relaxed">{seg.text}</p>;
    if (seg.kind === "player") {
      if (!seg.videoId) return <div className="animate-fadeIn rounded-lg bg-amber-100/10 p-4 text-center">🎵 {seg.title}</div>;
      return playing ? (
        <div onClick={(e) => e.stopPropagation()}>
          <YouTube videoId={seg.videoId} opts={{ width: "100%", height: "200", playerVars: { autoplay: 1 } }} />
        </div>
      ) : (
        <button
          type="button"
          className="animate-fadeIn w-full rounded-lg bg-amber-300 py-3 font-bold text-neutral-900"
          onClick={(e) => {
            e.stopPropagation();
            setPlaying(true);
          }}
        >
          ▶ 신청곡 듣기 · {seg.title}
        </button>
      );
    }
    return (
      <div className="animate-fadeIn space-y-4 pt-4">
        {photos.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((src) => (
              <img key={src} src={src} alt="" className="aspect-square w-full rounded object-cover" />
            ))}
          </div>
        )}
        <button type="button" onClick={share} className="w-full rounded-lg bg-amber-300 py-3 font-bold text-neutral-900">
          {copied ? "링크를 복사했어요" : "이 방송 친구에게 들려주기"}
        </button>
        <a href="/" onClick={(e) => e.stopPropagation()} className="block text-center text-sm text-amber-100/70 underline">
          나도 사연 보내기
        </a>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#14110f] text-amber-50" onClick={advance}>
      <header className="sticky top-0 z-10 flex items-center justify-between bg-[#14110f]/90 px-5 py-3 backdrop-blur">
        <span className="font-bold tracking-widest" style={{ fontFamily: "'Nanum Myeongjo', serif" }}>
          Adieu FM <span className="text-amber-300">20.26</span>
        </span>
        <span
          className={`rounded px-2 py-0.5 text-xs font-bold ${
            finished ? "bg-neutral-700 text-neutral-400" : "animate-pulse bg-red-600 text-white"
          }`}
        >
          ON AIR
        </span>
      </header>
      {photos.length > 0 && !finished && (
        <div className="mx-auto mt-4 w-[86%] max-w-md overflow-hidden rounded-xl border-4 border-neutral-700">
          <img src={photos[photoIndex]} alt="" className="h-56 w-full object-cover opacity-90 transition-opacity duration-700" />
        </div>
      )}
      <main className="mx-auto max-w-md space-y-5 px-5 pb-40 pt-6">
        {segments.slice(0, shown).map((seg, i, arr) => (
          <div key={seg.id}>
            {(i === 0 || arr[i - 1].corner !== seg.corner) && (
              <h2 className="mb-2 mt-6 text-xs tracking-widest text-amber-300/80">{CORNER_TITLES[seg.corner]}</h2>
            )}
            {renderSegment(seg)}
          </div>
        ))}
      </main>
      {!finished && (
        <p className="fixed bottom-6 left-0 right-0 text-center text-xs text-amber-100/60">화면을 탭하면 다음 사연으로 넘어가요</p>
      )}
    </div>
  );
}
