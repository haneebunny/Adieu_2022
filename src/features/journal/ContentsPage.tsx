import Link from "next/link";
import { useEffect, useState } from "react";
import JournalFrame from "./components/JournalFrame";
import styles from "./components/journal.module.css";
import { chapterStatus, photosComplete } from "./progress";
import { ChapterInfo, chapterLabel, CLOSING_CHAPTER, ChapterNo, PHOTO_CHAPTER, QUESTION_CHAPTERS } from "./questions";

type Row = { info: ChapterInfo; dots: string; done: boolean };

export default function ContentsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    const s = window.localStorage;
    const qRows = QUESTION_CHAPTERS.map((info) => {
      const st = chapterStatus(s, info.no as ChapterNo);
      return { info, dots: st.answered.map((a) => (a ? "●" : "○")).join(""), done: st.passedAll };
    });
    const photos = photosComplete(s);
    setRows([...qRows, { info: PHOTO_CHAPTER, dots: photos ? "✦" : "대표 1 + 5~10장", done: photos }, { info: CLOSING_CHAPTER, dots: "비밀 단어", done: false }]);
  }, []);
  const nowIndex = rows.findIndex((r) => !r.done);

  return (
    <JournalFrame image="/img/river_2.webp" topbar={{ position: "목차", back: false }}>
      <div className={`${styles.sheet} ${styles.sheetIn}`}>
        <div className={styles.label}>CONTENTS</div>
        <div className={styles.question} style={{ textAlign: "center", minHeight: 0, marginBottom: 12 }}>
          목차
        </div>
        {rows.map((r, i) => (
          <Link key={r.info.no} href={r.info.href} className={`${styles.tocRow} ${i === nowIndex ? styles.tocNow : ""}`}>
            <b>{chapterLabel(r.info)}</b>
            <span className={styles.dots}>
              {r.dots}
              {r.done && r.info.no <= 5 ? " ✦" : ""}
            </span>
          </Link>
        ))}
      </div>
    </JournalFrame>
  );
}
