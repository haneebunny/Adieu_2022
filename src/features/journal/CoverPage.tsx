import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { getOrCreateDraftId } from "../record/draft";
import { NAME_KEY, PREVIOUS_KEY } from "../record/storage";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { resumeHref } from "./progress";

type Past = "none" | "first" | "checking" | "found" | "failed";

function formatDate(date: unknown): string {
  const m = typeof date === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일에 쓴 ` : "";
}

export default function CoverPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [past, setPast] = useState<Past>("none");
  const [foundDate, setFoundDate] = useState("");
  const reqRef = useRef(0);
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) || "");
    const prev = localStorage.getItem(PREVIOUS_KEY);
    if (prev) {
      setLinkedId(prev);
      setPast("found");
    }
  }, []);

  const connect = async () => {
    if (past === "found" || past === "checking") return;
    const trimmed = name.trim();
    if (!trimmed) {
      setPast("none");
      setMessage("먼저 이름을 적어 주세요.");
      return;
    }
    const id = ++reqRef.current;
    setPast("checking");
    setMessage("");
    try {
      const res = await fetch("/api/past-record/find", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (id !== reqRef.current) return;
      if (res.ok && json.ok && json.publicId) {
        setLinkedId(json.publicId);
        setFoundDate(formatDate(json.date));
        setPast("found");
      } else {
        setLinkedId(null);
        setPast("failed");
        setMessage(
          res.status === 404
            ? "이 이름으로 된 작년 기록이 없어요. 작년에 쓴 이름과 똑같이 적어 주세요. 비교 없이 계속할 수도 있어요."
            : json.message || "잠시 후 다시 시도해 주세요.",
        );
      }
    } catch {
      if (id !== reqRef.current) return;
      setPast("failed");
      setMessage("잠시 후 다시 시도해 주세요.");
    }
  };

  const start = () => {
    getOrCreateDraftId(localStorage);
    if (past === "found" && linkedId) localStorage.setItem(PREVIOUS_KEY, linkedId);
    else localStorage.removeItem(PREVIOUS_KEY);
    router.push(resumeHref(localStorage));
  };

  const checking = past === "checking";
  const canStart = name.trim() !== "" && (past === "first" || past === "found" || past === "failed" || checking);

  return (
    <JournalFrame image="/img/river_0.webp" topbar={null}>
      <div className={styles.center}>
        <div className={styles.kicker}>A YEAR-END JOURNAL</div>
        <div className={styles.title}>
          Adieu,
          <br />
          2026
        </div>
        <div className={styles.sub}>올해를 천천히 적어 내려가는 밤</div>
        <input
          aria-label="이름"
          className={styles.sign}
          value={name}
          placeholder="이름"
          onChange={(e) => {
            setName(e.target.value);
            if (past === "found" || past === "failed" || past === "checking") {
              reqRef.current++;
              setPast("none");
              setLinkedId(null);
            }
            setMessage("");
            localStorage.setItem(NAME_KEY, e.target.value);
          }}
        />
        <div className={styles.note}>이름을 적어 주세요</div>

        {(
          <div style={{ marginTop: 24 }}>
            <div className={styles.sub} style={{ marginTop: 0 }}>작년에도 Adieu 했어요?</div>
            <div style={{ marginTop: 10 }}>
              <button type="button" className={`${styles.pill} ${past === "checking" || past === "found" || past === "failed" ? styles.pillOn : ""}`} disabled={checking} onClick={connect}>
                했어요
              </button>
              <button type="button" className={`${styles.pill} ${past === "first" ? styles.pillOn : ""}`} disabled={checking} onClick={() => { reqRef.current++; setPast("first"); setLinkedId(null); setMessage(""); }}>
                처음이에요
              </button>
            </div>
            {past === "checking" && <div className={styles.note}>작년 기록을 찾는 중…</div>}
            {past === "failed" && <div className={styles.note}>{message}</div>}
            {past === "none" && message && <div className={styles.note}>{message}</div>}
            {past === "found" && <div className={styles.note}>{foundDate}작년 기록을 찾았어요 ✦</div>}
          </div>
        )}

        {canStart && (
          <button type="button" className={`${styles.pill} ${styles.start}`} disabled={checking} onClick={start}>
            펜을 들다
          </button>
        )}
      </div>
    </JournalFrame>
  );
}
