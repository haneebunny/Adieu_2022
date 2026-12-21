import { CSSProperties, useState } from "react";
import styles from "./radio.module.css";

type Props = {
  src: string;
  size: "large" | "small" | "pile";
  tilt: number;
  delay?: number;
  className?: string;
  style?: CSSProperties;
};

const SIZE = { large: styles.large, small: styles.small, pile: styles.pileCard };

/** 살짝 기울인 흰 테두리 사진 카드. 사진을 못 불러와도 크기는 그대로 둔다. */
export default function Polaroid({ src, size, tilt, delay = 0, className = "", style: extra }: Props) {
  const [broken, setBroken] = useState(false);
  const style = { ...extra, "--tilt": `${tilt}deg`, animationDelay: `${delay}ms` } as CSSProperties;
  return (
    <figure className={`${styles.polaroid} ${SIZE[size]} ${className}`} style={style}>
      <span className={styles.photo}>
        {!broken && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} />
        )}
      </span>
    </figure>
  );
}
