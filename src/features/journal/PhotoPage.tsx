import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import PhotoPicker from "../photoUpload/PhotoPicker";
import ChapterCover from "./components/ChapterCover";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { useInkWriter, useReducedMotion } from "./ink/hooks";
import { chapterLabel, PHOTO_CHAPTER, questionsOf } from "./questions";

export default function PhotoPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [phase, setPhase] = useState<"cover" | "sheet">("cover");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  useEffect(() => setUserName(localStorage.getItem("name")), []);
  const endCover = useCallback(() => setPhase("sheet"), []);
  const onReadyChange = useCallback((v: boolean) => setReady(v), []);
  const onBusyChange = useCallback((v: boolean) => setBusy(v), []);
  useEffect(() => {
    if (phase !== "sheet" || !writer || !qRef.current || qRef.current.childNodes.length) return;
    let alive = true;
    const t = setTimeout(() => {
      if (!alive || !qRef.current) return;
      writer.write(qRef.current, "올해의 대표 사진을 정하자면?").then(() => {
        if (alive && !(document.activeElement instanceof HTMLTextAreaElement)) writer.away();
      });
    }, 650);
    return () => {
      alive = false;
      clearTimeout(t);
      writer.clear();
    };
  }, [phase, writer]);

  return (
    <JournalFrame image={PHOTO_CHAPTER.image} lit={phase === "cover"} rootRef={rootRef} topbar={phase === "sheet" ? { position: "사진" } : null}>
      {phase === "cover" && <ChapterCover info={PHOTO_CHAPTER} onDone={endCover} />}
      {phase === "sheet" && (
        <div className={`${styles.sheet} ${styles.sheetIn}`}>
          <div className={styles.label}>{chapterLabel(PHOTO_CHAPTER)}</div>
          <div ref={qRef} className={`${styles.question} j-ink-q`} />
          <PhotoPicker userName={userName} onReadyChange={onReadyChange} onBusyChange={onBusyChange} />
          <div className={styles.actions} style={{ justifyContent: "center", gap: 12 }}>
            <Link href={`/river/5?q=${questionsOf(5).length - 1}`} className={styles.skip} style={{ display: "inline-flex", alignItems: "center" }}>
              ← 이전
            </Link>
            {ready && busy ? (
              <span className={styles.note} style={{ color: "#6b4a24" }}>아직 올리는 중이에요…</span>
            ) : ready ? (
              <Link href="/river/end" className={styles.leave} style={{ display: "inline-flex", alignItems: "center" }}>
                다 골랐어!
              </Link>
            ) : (
              <span className={styles.note} style={{ color: "#6b4a24" }}>대표 사진 1장과 사진 5장 이상이 올라가면 다음으로 갈 수 있어요.</span>
            )}
          </div>
        </div>
      )}
    </JournalFrame>
  );
}
