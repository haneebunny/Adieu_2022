import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { extractPublicId } from "../pastLink/extractPublicId";
import { getOrCreateDraftId } from "../record/draft";
import { NAME_KEY, PREVIOUS_KEY } from "../record/storage";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { resumeHref } from "./progress";

type Past = "none" | "first" | "linking" | "checking" | "found" | "failed";

export default function CoverPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [past, setPast] = useState<Past>("none");
  const [link, setLink] = useState("");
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
    const publicId = extractPublicId(link);
    if (!publicId) {
      setPast("failed");
      setMessage("링크나 아이디를 다시 확인해 주세요.");
      return;
    }
    setPast("checking");
    try {
      const res = await fetch("/api/past-record/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, publicId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setLinkedId(publicId);
        setPast("found");
      } else {
        setPast("failed");
        setMessage(json.message || "작년 기록을 찾지 못했어요.");
      }
    } catch {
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

  const canStart = name.trim() !== "" && (past === "first" || past === "found" || past === "failed");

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
            localStorage.setItem(NAME_KEY, e.target.value);
          }}
        />
        <div className={styles.note}>이름을 적어 주세요</div>

        {name.trim() && (
          <div style={{ marginTop: 24 }}>
            <div className={styles.sub} style={{ marginTop: 0 }}>작년에도 Adieu 했어요?</div>
            <div style={{ marginTop: 10 }}>
              <button type="button" className={`${styles.pill} ${past === "linking" || past === "checking" || past === "found" || past === "failed" ? styles.pillOn : ""}`} onClick={() => setPast(past === "found" ? "found" : "linking")}>
                했어요
              </button>
              <button type="button" className={`${styles.pill} ${past === "first" ? styles.pillOn : ""}`} onClick={() => { setPast("first"); setLinkedId(null); }}>
                처음이에요
              </button>
            </div>
            {(past === "linking" || past === "checking" || past === "failed") && (
              <div style={{ marginTop: 14 }}>
                <input aria-label="작년 결과 링크" className={styles.sign} value={link} placeholder="작년 결과 링크나 아이디" onChange={(e) => setLink(e.target.value)} />
                <button type="button" className={styles.pill} style={{ marginTop: 10 }} disabled={past === "checking" || !link.trim()} onClick={connect}>
                  {past === "checking" ? "찾는 중…" : "연결하기"}
                </button>
                {past === "failed" && <div className={styles.note}>{message} 비교 없이 계속할 수도 있어요.</div>}
              </div>
            )}
            {past === "found" && <div className={styles.note}>작년 기록을 찾았어요. 엔딩에서 같이 들려줄게요.</div>}
          </div>
        )}

        {canStart && (
          <button type="button" className={styles.pill} style={{ marginTop: 26 }} onClick={start}>
            펜을 들다
          </button>
        )}
      </div>
    </JournalFrame>
  );
}
