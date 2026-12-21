import Link from "next/link";
import { ReactNode, RefObject, useEffect, useState } from "react";
import { loadSky, SkyMap, subscribeSky } from "../sky/skyStore";
import styles from "./journal.module.css";

function hashDelay(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return `${-(Math.abs(h) % 3000)}ms`;
}

export function useSky(): { map: SkyMap; bornKey: string | null } {
  const [state, setState] = useState<{ map: SkyMap; bornKey: string | null }>({ map: {}, bornKey: null });
  useEffect(() => {
    setState({ map: loadSky(window.localStorage), bornKey: null });
    return subscribeSky((bornKey) => setState({ map: loadSky(window.localStorage), bornKey }));
  }, []);
  return state;
}

type Props = {
  image: string;
  lit?: boolean;
  topbar?: { position?: string; back?: boolean } | null;
  rootRef?: RefObject<HTMLDivElement>;
  children?: ReactNode;
};

export default function JournalFrame({ image, lit, topbar, rootRef, children }: Props) {
  const { map, bornKey } = useSky();
  const keys = Object.keys(map);
  return (
    <div ref={rootRef} className={styles.root}>
      <div className={`${styles.bg} ${lit ? styles.bgLit : ""}`} style={{ backgroundImage: `url(${image})` }} />
      <div className={`${styles.shade} ${lit ? styles.shadeOff : ""}`} />
      <div className={styles.vig} />
      <div className={styles.sky} aria-hidden>
        {keys.map((k) => (
          <i
            key={k}
            className={`j-star${k === bornKey ? " j-born" : ""}`}
            style={{ left: `${map[k].x * 100}%`, top: `${map[k].y * 100}%`, animationDelay: k === bornKey ? undefined : hashDelay(k) }}
          />
        ))}
      </div>
      {topbar && (
        <div className={styles.topbar}>
          {topbar.back === false ? <span /> : <Link href="/river/contents">← 목차</Link>}
          <span>{topbar.position || ""}</span>
          <span aria-label={`모은 빛 ${keys.length}개`}>✦ 빛 {keys.length}</span>
        </div>
      )}
      {children}
    </div>
  );
}
