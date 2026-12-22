import { useState } from "react";
import styles from "./radio.module.css";

type Props = {
  id: string;
  title?: string;
  channel?: string;
  /** 지금 Beat가 아니면 탭 순서에서 뺀다 */
  active: boolean;
  /** 카드를 눌러 영상을 열 때(배경음을 끈다) */
  onOpen: () => void;
};

/** 영상 답 아래 카드. 썸네일은 바로 보이고, 깨지면 어두운 16:9 자리만 남는다. */
export default function VideoCard({ id, title, channel, active, onOpen }: Props) {
  const [broken, setBroken] = useState(false);
  const href = `https://www.youtube.com/watch?v=${id}`;
  return (
    <a
      className={styles.videoCard}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={active ? 0 : -1}
      aria-label={title ? `유튜브에서 보기: ${title}` : "유튜브에서 영상 보기"}
      data-video={id}
      onClick={(e) => {
        e.stopPropagation();
        e.currentTarget.blur(); // 돌아와서 Space/Enter로 계속 넘길 수 있게
        onOpen();
      }}
    >
      <span className={styles.videoThumb}>
        {!broken && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
          />
        )}
        <span className={styles.videoPlay} aria-hidden>
          ▶
        </span>
      </span>
      {(title || channel) && (
        <span className={styles.videoMeta}>
          {title && <span className={styles.videoTitle}>{title}</span>}
          {channel && <span className={styles.videoChannel}>{channel}</span>}
        </span>
      )}
    </a>
  );
}
