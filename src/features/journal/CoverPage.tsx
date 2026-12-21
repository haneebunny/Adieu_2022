import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { getOrCreateDraftId } from "../record/draft";
import { NAME_KEY, OLDER_KEY, PREVIOUS_KEY } from "../record/storage";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { FoundPast, foundMessage, parseFound } from "./pastFound";
import { resumeHref } from "./progress";

type Past = "none" | "first" | "checking" | "found" | "failed";

export default function CoverPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [past, setPast] = useState<Past>("none");
  const reqRef = useRef(0);
  const [linked, setLinked] = useState<FoundPast | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setName(localStorage.getItem(NAME_KEY) || "");
    // 예전에 찾아 둔 기록이 있으면 그대로 이어 간다(날짜는 저장하지 않으므로 날짜 없는 문구가 된다)
    const recent = localStorage.getItem(PREVIOUS_KEY);
    const older = localStorage.getItem(OLDER_KEY);
    if (recent || older) {
      setLinked({ recent: recent || null, date: "", older: older || null });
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
      const found = res.ok && json.ok ? parseFound(json) : null;
      if (found) {
        setLinked(found);
        setPast("found");
      } else {
        setLinked(null);
        setPast("failed");
        setMessage(
          res.status === 404
            ? "이 이름으로 된 기록이 없어요. 작년에 쓴 이름과 똑같이 적어 주세요. 그때 성 없이 이름만 적었다면 이름만 적어 보세요. 비교 없이 계속할 수도 있어요."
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
    const keep = past === "found" && linked ? linked : null;
    if (keep && keep.recent) localStorage.setItem(PREVIOUS_KEY, keep.recent);
    else localStorage.removeItem(PREVIOUS_KEY);
    if (keep && keep.older) localStorage.setItem(OLDER_KEY, keep.older);
    else localStorage.removeItem(OLDER_KEY);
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
          placeholder="예: 김하늘"
          onChange={(e) => {
            setName(e.target.value);
            if (past === "found" || past === "failed" || past === "checking") {
              reqRef.current++;
              setPast("none");
              setLinked(null);
            }
            setMessage("");
            localStorage.setItem(NAME_KEY, e.target.value);
          }}
        />
        <div className={styles.note}>성까지 포함해 이름을 적어 주세요</div>

        {(
          <div style={{ marginTop: 24 }}>
            <div className={styles.sub} style={{ marginTop: 0 }}>작년에도 Adieu 했어요?</div>
            <div style={{ marginTop: 10 }}>
              <button type="button" className={`${styles.pill} ${past === "checking" || past === "found" || past === "failed" ? styles.pillOn : ""}`} disabled={checking} onClick={connect}>
                했어요
              </button>
              <button type="button" className={`${styles.pill} ${past === "first" ? styles.pillOn : ""}`} disabled={checking} onClick={() => { reqRef.current++; setPast("first"); setLinked(null); setMessage(""); }}>
                처음이에요
              </button>
            </div>
            {past === "checking" && <div className={styles.note}>작년 기록을 찾는 중…</div>}
            {past === "failed" && <div className={styles.note}>{message}</div>}
            {past === "none" && message && <div className={styles.note}>{message}</div>}
            {past === "found" && linked && <div className={styles.note}>{foundMessage(linked)}</div>}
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
