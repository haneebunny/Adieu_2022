import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { getOrCreateDraftId } from "../record/draft";
import { NAME_KEY } from "../record/storage";
import { collectSubmission } from "../submit/collectSubmission";
import ChapterCover from "./components/ChapterCover";
import InkField from "./components/InkField";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { useInkWriter, useReducedMotion } from "./ink/hooks";
import { chapterLabel, CLOSING_CHAPTER } from "./questions";
import { SITE_URL } from "../meta/SiteMeta";

const MIN_SECRET = 4;
const NAME_MISSING = "이름이 비어 있어요. 첫 화면에서 이름을 적어 주세요.";
const NAME_REJECTED = "이름을 확인해 주세요.";

function storedName(): string {
  try {
    return (localStorage.getItem(NAME_KEY) || "").trim();
  } catch {
    return "";
  }
}

export default function SealPage() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [phase, setPhase] = useState<"cover" | "sheet">("cover");
  const [secret, setSecret] = useState("");
  const [sending, setSending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [needPhotos, setNeedPhotos] = useState(false);
  const [needName, setNeedName] = useState(false);
  const [publicId, setPublicId] = useState<string | null>(null);
  const [existing, setExisting] = useState(false);
  const endCover = useCallback(() => setPhase("sheet"), []);
  const secretOk = Array.from(secret.trim()).length >= MIN_SECRET;

  useEffect(() => {
    if (phase !== "sheet" || !writer || !qRef.current || qRef.current.childNodes.length) return;
    let alive = true;
    const t = setTimeout(() => {
      if (!alive || !qRef.current) return;
      writer.write(qRef.current, "내년에 이 기록을 찾을 비밀 단어를 정해 줘").then(() => {
        if (alive && !(document.activeElement instanceof HTMLTextAreaElement)) writer.away();
      });
    }, 650);
    return () => {
      alive = false;
      clearTimeout(t);
      writer.clear();
    };
  }, [phase, writer]);

  /* 봉인 때 AI가 사연을 읽느라 몇 초 더 걸린다. 3초가 지나면 문구를 바꾼다 */
  useEffect(() => {
    if (!sending) {
      setSlow(false);
      return;
    }
    const t = window.setTimeout(() => setSlow(true), 3000);
    return () => window.clearTimeout(t);
  }, [sending]);

  const seal = async () => {
    if (!secretOk || sending) return;
    setNeedPhotos(false);
    /* 이름이 없으면 서버까지 보내지 않고 첫 화면으로 안내한다 */
    if (!storedName()) {
      setNeedName(true);
      setError(NAME_MISSING);
      return;
    }
    setNeedName(false);
    setError("");
    setSending(true);
    try {
      getOrCreateDraftId(localStorage);
      const payload = collectSubmission(localStorage, secret);
      if (!payload.photos) {
        setNeedPhotos(true);
        setError("대표 사진이 아직 없어요.");
        return;
      }
      const res = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.publicId) {
        setExisting(json.existing === true);
        setPublicId(json.publicId);
      }
      else {
        setError(json.message || "저장 중 문제가 생겼어요. 다시 보내 주세요.");
        if (res.status === 400 && /사진/.test(json.message || "")) setNeedPhotos(true);
        if (json.message === NAME_REJECTED) setNeedName(true);
      }
    } catch {
      setError("네트워크가 불안정해요. 다시 보내 주세요.");
    } finally {
      setSending(false);
    }
  };

  return (
    <JournalFrame image={CLOSING_CHAPTER.image} lit={phase === "cover"} rootRef={rootRef} topbar={phase === "sheet" ? { position: "마치며" } : null}>
      {phase === "cover" && <ChapterCover info={CLOSING_CHAPTER} onDone={endCover} />}
      {phase === "sheet" && !publicId && (
        <div className={`${styles.sheet} ${styles.sheetIn}`}>
          <div className={styles.label}>{chapterLabel(CLOSING_CHAPTER)}</div>
          <div ref={qRef} className={`${styles.question} j-ink-q`} />
          <InkField writer={writer} value={secret} onChange={setSecret} ariaLabel="비밀 단어" placeholder={`${MIN_SECRET}자 이상`} onEnter={seal} />
          <div className={styles.actions}>
            {sending ? (
              <span />
            ) : (
              <Link href="/river/6" className={styles.skip} style={{ display: "inline-flex", alignItems: "center" }}>
                ← 이전
              </Link>
            )}
            <button type="button" className={styles.leave} disabled={!secretOk || sending} onClick={seal}>
              {sending ? (slow ? "DJ가 사연을 읽는 중…" : "봉인하는 중…") : "봉인하기"}
            </button>
          </div>
          {error && (
            <div className={styles.reaction} style={{ color: "#7a4c1c" }}>
              {error}{" "}
              {needPhotos && (
                <Link href="/river/6" style={{ textDecoration: "underline" }}>
                  사진 단계로 돌아가기
                </Link>
              )}
              {needName && (
                <Link href="/" style={{ textDecoration: "underline" }}>
                  첫 화면으로 돌아가기
                </Link>
              )}
            </div>
          )}
        </div>
      )}
      {phase === "sheet" && publicId && (
        <div className={`${styles.sheet} ${styles.sheetIn}`} style={{ textAlign: "center" }}>
          <div className={styles.label}>봉인 완료</div>
          <div className={styles.question} style={{ minHeight: 0 }}>올해의 기록을 봉인했어요</div>
          <p style={{ marginTop: 16, fontSize: 13 }}>내 결과 링크</p>
          <p style={{ wordBreak: "break-all", fontSize: 13, background: "rgba(255,255,255,.35)", padding: 8, borderRadius: 6 }}>{`${SITE_URL}/river/ending_credit/${publicId}`}</p>
          {existing ? (
            <p style={{ marginTop: 12, fontSize: 13 }}>이미 처음 정한 비밀 단어로 봉인돼 있어요. 그 단어나 위 링크로 찾을 수 있어요.</p>
          ) : (
            <>
              <p style={{ marginTop: 12, fontSize: 13 }}>내 비밀 단어</p>
              <p style={{ fontSize: 20, fontFamily: "'Nanum Myeongjo', serif", fontWeight: 700 }}>{secret.trim()}</p>
              <p style={{ marginTop: 12, fontSize: 12, color: "#6b4a24" }}>
                내년에 작년 기록을 찾을 때 필요해요. 캡처해 두세요!
                <br />
                (둘 중 하나만 있어도 찾을 수 있어요)
              </p>
            </>
          )}
          <button type="button" className={styles.leave} style={{ marginTop: 20 }} onClick={() => router.push(`/river/finale/${publicId}`)}>
            라디오 켜기
          </button>
        </div>
      )}
    </JournalFrame>
  );
}
