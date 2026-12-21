import { useEffect, useState } from "react";
import type { ChapterInfo } from "../questions";
import { chapterLabel } from "../questions";
import styles from "./journal.module.css";

type Props = { info: ChapterInfo; onDone: () => void };

export default function ChapterCover({ info, onDone }: Props) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setOn(true), 500);
    const b = setTimeout(onDone, 3600);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [onDone]);
  return (
    <>
      <div className={`${styles.coverFade} ${on ? styles.coverFadeOn : ""}`} aria-hidden />
      <div className={`${styles.cover} ${on ? styles.coverOn : ""}`}>
        <div className={styles.coverNo}>{info.english}</div>
        <div className={styles.coverTitle}>{chapterLabel(info)}</div>
        <div className={styles.coverTap}>화면을 눌러 시작하기</div>
      </div>
      <button type="button" className={styles.tapLayer} aria-label="화면을 눌러 시작하기" onClick={onDone} />
    </>
  );
}
