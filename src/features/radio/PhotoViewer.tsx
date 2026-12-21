import { useEffect, useRef, useState } from "react";
import styles from "./radio.module.css";

type Props = {
  photos: string[];
  index: number;
  reduced: boolean;
  onIndex: (index: number) => void;
  onClose: () => void;
};

const SWIPE_PX = 40;
const FADE_MS = 250;
const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

/** 끝 화면 사진을 전체 화면으로 크게 본다(설계 4.7). 열고 닫을 때 opacity로만 페이드한다. */
export default function PhotoViewer({ photos, index, reduced, onIndex, onClose }: Props) {
  const [shown, setShown] = useState(false);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipeRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const swipedRef = useRef(false);
  const closingRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);

  const n = photos.length;
  const src = photos[index];
  const go = (d: number) => {
    if (n > 1) onIndex((index + d + n) % n);
  };
  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setShown(false);
    if (reduced) onClose();
    else timerRef.current = window.setTimeout(onClose, FADE_MS);
  };
  const actRef = useRef({ go, close });
  actRef.current = { go, close };

  // 열리면 닫기 버튼으로 초점을 옮기고, 닫히면 연 카드로 돌려준다
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (closeRef.current) closeRef.current.focus({ preventScroll: true });
    const raf = window.requestAnimationFrame(() => setShown(true));
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timerRef.current);
      if (before && before.isConnected && before.focus) before.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        actRef.current.close();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        actRef.current.go(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        actRef.current.go(1);
      } else if (e.key === "Tab") {
        // 대화 상자 안에서만 초점이 돈다
        const dialog = dialogRef.current;
        if (!dialog) return;
        const items = Array.prototype.slice.call(dialog.querySelectorAll("button")) as HTMLElement[];
        if (items.length === 0) return;
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at < 0 || at === items.length - 1 ? 0 : at + 1;
        e.preventDefault();
        items[next].focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    swipeRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    swipedRef.current = false;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      swipedRef.current = true;
      go(dx < 0 ? 1 : -1);
    }
  };
  const onClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // 방송 넘기기로 가지 않게
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    if ((e.target as HTMLElement).hasAttribute("data-backdrop")) close();
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="사진 크게 보기"
      data-backdrop=""
      className={cx(styles.viewer, shown && styles.viewerOn, reduced && styles.viewerReduced)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipeRef.current = null;
      }}
      onClick={onClick}
    >
      <p className={styles.viewerCount} aria-live="polite">
        {index + 1} / {n}
      </p>
      <button ref={closeRef} type="button" className={styles.viewerClose} aria-label="닫기" onClick={close}>
        ✕
      </button>
      <div className={styles.viewerStage} data-backdrop="">
        {broken[src] ? (
          <div className={styles.viewerBroken}>사진을 불러오지 못했어요</div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt={`사진 ${index + 1}`}
            className={styles.viewerImg}
            draggable={false}
            onError={() => setBroken((b) => ({ ...b, [src]: true }))}
          />
        )}
      </div>
      {n > 1 && (
        <>
          <button type="button" className={cx(styles.viewerNav, styles.viewerPrev)} aria-label="이전 사진" onClick={() => go(-1)}>
            ‹
          </button>
          <button type="button" className={cx(styles.viewerNav, styles.viewerNext)} aria-label="다음 사진" onClick={() => go(1)}>
            ›
          </button>
        </>
      )}
    </div>
  );
}
