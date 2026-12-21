import styles from "./radio.module.css";

export type SkyLight = { key: string; x: number; y: number; look: "normal" | "warm" | "dim"; born: boolean };

type Props = { image: string; lights: SkyLight[]; gone: boolean; amber: boolean; reduced: boolean };

function hash(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** 어둡게 깐 그림 + 하늘의 빛 + 「1년 전 오늘」 호박색 덮개 */
export default function RadioSky({ image, lights, gone, amber, reduced }: Props) {
  return (
    <>
      <div className={styles.bg} style={{ backgroundImage: `url(${image})` }} />
      <div className={styles.vig} />
      <div className={`${styles.sky} ${gone ? styles.skyGone : ""} ${reduced ? styles.skyReduced : ""}`} aria-hidden>
        {lights.map((l) => (
          <span
            key={l.key}
            className={`${styles.lightWrap} ${l.look === "dim" ? styles.lightDim : ""}`}
            style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%`, transitionDelay: gone ? `${hash(l.key) % 900}ms` : "0ms" }}
          >
            <i
              className={`j-star${l.born ? " j-born" : ""} ${l.look === "warm" ? styles.warmStar : ""}`}
              style={{ animationDelay: l.born ? undefined : `${-(hash(l.key) % 3000)}ms` }}
            />
          </span>
        ))}
      </div>
      <div className={`${styles.amber} ${amber ? styles.amberOn : ""}`} />
    </>
  );
}
