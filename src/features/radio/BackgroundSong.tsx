import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import YouTube, { YouTubeEvent } from "react-youtube";
import styles from "./radio.module.css";

/** YT.Player의 동기 메서드 중 여기서 쓰는 것만. 이벤트의 target은 감싸지 않은 원래 플레이어다. */
type RawPlayer = {
  playVideo(): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getPlayerState(): number;
  addEventListener?: (event: string, listener: () => void) => void;
};

export type SongHandle = {
  /** 소리를 끄거나(true) 켜고 다시 재생한다(false). 클릭 처리 안에서 바로 부른다. */
  setMuted(muted: boolean): void;
  /** 막혀 있으면 소리를 켜고 다시 재생해 본다. 탭 처리 안에서 바로 부른다. 되면 onPlaying, 안 되면 그대로 막힘. */
  retry(): void;
};

type Props = {
  videoId: string;
  /** 브라우저가 소리 있는 재생을 막았다(소리 없이 흐르게 해 둔다) */
  onBlocked: () => void;
  /** 막혔던 재생이 소리와 함께 흐르기 시작했다 */
  onPlaying: () => void;
  /** 영상을 쓸 수 없다(삭제, 퍼가기 금지 등) */
  onUnavailable: () => void;
  /** 미리보기 전용: 막힌 상태를 억지로 만든다 */
  forceBlocked?: boolean;
};

const PLAYING = 1;
const BUFFERING = 3;
const CHECK_MS = 1500;
const MAX_BUFFER_CHECKS = 4;

/** 신청곡을 화면에 보이지 않는 1×1 플레이어로 반복 재생한다(설계 4.7, 예전 Ending과 같은 방식). */
const BackgroundSong = forwardRef<SongHandle, Props>(function BackgroundSong(
  { videoId, onBlocked, onPlaying, onUnavailable, forceBlocked },
  ref
) {
  const playerRef = useRef<RawPlayer | null>(null);
  const wantMutedRef = useRef(false);
  const blockedRef = useRef(false);
  const timerRef = useRef<number | undefined>(undefined);
  const cbRef = useRef({ onBlocked, onPlaying, onUnavailable });
  cbRef.current = { onBlocked, onPlaying, onUnavailable };

  const opts = useMemo(
    () => ({
      width: "1",
      height: "1",
      playerVars: { autoplay: 1 as const, loop: 1 as const, playlist: videoId, playsinline: 1 as const, controls: 0 as const },
    }),
    [videoId]
  );

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const markBlocked = () => {
    if (blockedRef.current || wantMutedRef.current) return;
    blockedRef.current = true;
    const p = playerRef.current;
    // 소리 없이라도 흐르게 해 두면, 칩을 누를 때 소리만 켜면 된다
    try {
      if (p) {
        p.mute();
        p.playVideo();
      }
    } catch {
      // 플레이어가 아직 준비되지 않았다
    }
    cbRef.current.onBlocked();
  };

  // 재생 중이고 원하지 않는데 음소거돼 있지 않으면 괜찮다. 버퍼링이면 조금 더 기다린다.
  const check = (tries: number) => {
    const p = playerRef.current;
    if (!p || wantMutedRef.current) return;
    let state = -1;
    let muted = false;
    try {
      state = p.getPlayerState();
      muted = p.isMuted();
    } catch {
      return;
    }
    if (state === PLAYING && !muted) return;
    if (state === BUFFERING && tries < MAX_BUFFER_CHECKS) {
      timerRef.current = window.setTimeout(() => check(tries + 1), CHECK_MS);
      return;
    }
    blockedRef.current = false;
    markBlocked();
  };

  const scheduleCheck = () => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => check(0), CHECK_MS);
  };

  useImperativeHandle(ref, () => ({
    setMuted(muted: boolean) {
      wantMutedRef.current = muted;
      const p = playerRef.current;
      if (!p) return; // 준비되면 onReady가 wantMuted를 따른다
      try {
        if (muted) {
          window.clearTimeout(timerRef.current);
          p.mute();
        } else {
          blockedRef.current = false;
          p.unMute();
          p.playVideo();
          scheduleCheck(); // 그래도 막히면 칩을 다시 띄운다
        }
      } catch {
        // 플레이어가 사라지는 중
      }
    },
    retry() {
      const p = playerRef.current;
      if (!p || wantMutedRef.current || !blockedRef.current) return;
      try {
        p.unMute();
        p.playVideo();
      } catch {
        return;
      }
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        if (wantMutedRef.current) return;
        try {
          if (p.getPlayerState() === PLAYING && !p.isMuted()) {
            blockedRef.current = false;
            cbRef.current.onPlaying();
          } else {
            blockedRef.current = false;
            markBlocked(); // 다시 소리 없이 흐르게 두고 칩을 남긴다
          }
        } catch {
          // 플레이어가 사라지는 중
        }
      }, 600);
    },
  }));

  const onReady = (e: YouTubeEvent) => {
    const p = e.target as unknown as RawPlayer;
    playerRef.current = p;
    try {
      if (p.addEventListener) p.addEventListener("onAutoplayBlocked", () => markBlocked());
      if (wantMutedRef.current) p.mute();
      p.playVideo();
    } catch {
      return;
    }
    if (forceBlocked) {
      markBlocked();
      return;
    }
    scheduleCheck();
  };

  const onStateChange = (e: YouTubeEvent<number>) => {
    if (e.data !== PLAYING || !blockedRef.current || forceBlocked) return;
    const p = playerRef.current;
    let muted = true;
    try {
      muted = p ? p.isMuted() : true;
    } catch {
      // 무시
    }
    if (!muted) {
      blockedRef.current = false;
      cbRef.current.onPlaying();
    }
  };

  return (
    <div className={styles.bgm} aria-hidden>
      <YouTube
        videoId={videoId}
        opts={opts}
        title="배경음"
        onReady={onReady}
        onStateChange={onStateChange}
        onError={() => cbRef.current.onUnavailable()}
      />
    </div>
  );
});

export default BackgroundSong;
