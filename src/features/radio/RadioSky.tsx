import type { CSSProperties } from "react";
import { useMemo } from "react";
import { awayOffset, hashKey, scatterOffset, stagger } from "./drama";
import styles from "./radio.module.css";

export type SkyLight = { key: string; x: number; y: number; look: "normal" | "warm" | "dim" | "big"; born: boolean };

/**
 * hold: 아직 정하는 중(빛 숨김, 움직임 없음) · away: 시작 연출 전(화면 밖) · gather: 시작 연출로 모여듦
 * on: 방송 중 · gone: 방송 종료(하나씩 꺼지며 흩어짐)
 */
export type SkyMode = "hold" | "away" | "gather" | "on" | "gone";

type Props = {
  image: string;
  lights: SkyLight[];
  mode: SkyMode;
  amber: boolean;
  /** 편지 낭독: 하늘이 숨을 죽이듯 어두워진다(덮개 opacity) */
  hush: boolean;
  /** 방송 종료: 완전한 어둠 */
  dark: boolean;
  reduced: boolean;
};

const LOOK_CLASS: Record<SkyLight["look"], string> = {
  normal: "",
  dim: "",
  warm: styles.warmStar,
  big: styles.bigStar,
};

/** 어둡게 깐 그림 + 하늘의 빛 + 「1년 전 오늘」 호박색 덮개 + 편지·방송 종료 덮개 */
export default function RadioSky({ image, lights, mode, amber, hush, dark, reduced }: Props) {
  const keys = lights.map((l) => l.key).join("|");
  // 하나씩 꺼지는 순서(약 1.4초 안), 모여드는 순서(약 0.35초 안)
  const outDelay = useMemo(() => stagger(keys ? keys.split("|") : [], 1400, 140), [keys]);
  const inDelay = useMemo(() => stagger(keys ? keys.split("|").reverse() : [], 350, 30), [keys]);
  return (
    <>
      <div className={styles.bg} style={{ backgroundImage: `url(${image})` }} />
      <div className={styles.vig} />
      <div className={`${styles.sky} ${styles[`sky_${mode}`]} ${reduced ? styles.skyReduced : ""}`} aria-hidden>
        {lights.map((l) => {
          const away = awayOffset(l.x, l.y, l.key);
          const scatter = scatterOffset(l.key);
          const style = {
            left: `${l.x * 100}%`,
            top: `${l.y * 100}%`,
            "--ax": `${away.dx}px`,
            "--ay": `${away.dy}px`,
            "--sx": `${scatter.dx}px`,
            "--sy": `${scatter.dy}px`,
            "--gd": `${inDelay[l.key] || 0}ms`,
            "--sd": `${outDelay[l.key] || 0}ms`,
          } as CSSProperties;
          return (
            <span key={l.key} className={`${styles.lightWrap} ${l.look === "dim" ? styles.lightDim : ""}`} style={style}>
              <i
                className={`j-star${l.born ? " j-born" : ""} ${LOOK_CLASS[l.look]}`}
                style={{ animationDelay: l.born ? undefined : `${-(hashKey(l.key) % 3000)}ms` }}
              />
            </span>
          );
        })}
      </div>
      <div className={`${styles.amber} ${amber ? styles.amberOn : ""}`} />
      <div className={`${styles.hush} ${hush ? styles.hushOn : ""}`} />
      <div className={`${styles.dark} ${dark ? styles.darkOn : ""}`} />
    </>
  );
}
