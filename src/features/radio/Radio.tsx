import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import BackgroundSong, { SongHandle } from "./BackgroundSong";
import { allPhotos, Beat, cornersOf, lightStyleFor, photoPlan, skyFromAnswers, splitQuotes, toBeats } from "./broadcast";
import { BRIDGE_MS, dialX, isBridge, isLetterBeat, tunedFrequency, withBridges } from "./drama";
import PhotoViewer from "./PhotoViewer";
import Polaroid from "./Polaroid";
import { buildRadioScript, LETTER_CORNER, Segment } from "./radioScript";
import RadioSky, { SkyLight, SkyMode } from "./RadioSky";
import { CORNER_TITLES } from "./scriptText";
import VideoCard from "./VideoCard";
import styles from "./radio.module.css";
import { useReducedMotion } from "../journal/ink/hooks";
import { SITE_URL } from "../meta/SiteMeta";
import { PHOTO_CHAPTER } from "../journal/questions";
import { flyToSky } from "../journal/sky/evaporate";
import { skyPointFor, SkyMap } from "../journal/sky/skyStore";
import { asText } from "../record/normalize";
import { endingCreditHref } from "../record/recordId";
import type { Answers, ReflectionRecord } from "../record/types";
import KeepsakeCard from "./KeepsakeCard";
import { extractYouTubeId, isVideoId, VIDEO_ANSWER_KEYS, VideoMeta } from "../record/video";

type Props = {
  record: ReflectionRecord;
  past: Answers | null;
  /** 2024(2년 전) 기록의 답 */
  older?: Answers | null;
  /** 미리보기 전용(?bgm=blocked): 배경음이 막힌 상태를 억지로 만든다 */
  bgmDebug?: "blocked";
};
/** signoff: 끝인사 뒤 「방송 종료」 장면(처음부터 들은 방송에서만) */
type Phase = "pending" | "intro" | "live" | "signoff" | "done";
/** plain: 끝 화면을 복원하거나 코너 다시 듣기 뒤 · rise: 방송 종료 뒤 아래에서 번져 올라옴 · quick: 방송 종료를 건너뜀 */
type DoneEntry = "plain" | "rise" | "quick";

const LIVE_KEY = "adieuLive";
/** 끝까지 들은 방송. 예전 결과를 보고 뒤로 오면 처음이 아니라 끝 화면으로 돌아온다(이 탭에서만). */
const DONE_KEY = (publicId: string) => `adieuDone:${publicId}`;
const HINT_TAPS = 3;
/** 편지가 모여 된 큰 빛 */
const LETTER_LIGHT = "radio-letter";
/** 다이얼 눈금 띠 폭(px) */
const DIAL_W = 168;
const PILE_TILTS = [-7, 5, -3, 8, -5, 3];
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const isSceneLine = (id: string) => /^2-4-\d+$/.test(id); // 명장면 목록 줄
const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

function Quoted({ text }: { text: string }) {
  return (
    <>
      {splitQuotes(text).map((p, i) =>
        p.quoted ? (
          <span key={i} className={styles.quote}>
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        )
      )}
    </>
  );
}

/** 공유받은 친구의 시작 연출: 19.87 … 20.26으로 주파수를 맞춘다(글자만 바뀐다) */
function TuneFreq({ start, reduced }: { start: boolean; reduced: boolean }) {
  const [text, setText] = useState(tunedFrequency(0));
  useEffect(() => {
    if (!start) return;
    if (reduced) {
      setText(tunedFrequency(1));
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const f = (now: number) => {
      const t = (now - t0) / 1100;
      setText(tunedFrequency(t));
      if (t < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [start, reduced]);
  return <b className={text === tunedFrequency(1) ? styles.freqLocked : styles.freq}>{text}</b>;
}

function OnAir({ on }: { on: boolean }) {
  return (
    <span className={styles.badge} role="status" aria-label={on ? "방송 중" : "방송 꺼짐"}>
      <span className={styles.badgeOff}>ON AIR</span>
      <span className={cx(styles.badgeLitWrap, on && styles.badgeOn)} aria-hidden>
        <span className={styles.badgeLit}>ON AIR</span>
      </span>
    </span>
  );
}

type FoundVideo = { title: string; channel: string };

/** 봉인 때 영상 정보를 찾아 두지 못한(예전) 기록의 영상 아이디들 */
function missingVideoIds(record: ReflectionRecord): string[] {
  const out: string[] = [];
  VIDEO_ANSWER_KEYS.forEach((k) => {
    const id = extractYouTubeId(asText(record.answers[k]));
    const meta = record.videos && record.videos[k];
    if (id && !(meta && meta.id === id) && out.indexOf(id) < 0) out.push(id);
  });
  return out;
}

export default function Radio({ record: given, past, older = null, bgmDebug }: Props) {
  const reduced = useReducedMotion();
  // 예전 기록이면 영상 제목을 /api/video-meta로 한 번씩 찾아 채운다(대본이 "이 영상" 대신 제목을 읽게)
  const [found, setFound] = useState<Record<string, FoundVideo>>({});
  const askedRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    missingVideoIds(given).forEach((id) => {
      if (askedRef.current[id] || !isVideoId(id)) return;
      askedRef.current[id] = true;
      fetch(`/api/video-meta?id=${encodeURIComponent(id)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!json || typeof json.title !== "string" || !json.title) return;
          const channel = typeof json.channel === "string" ? json.channel : "";
          setFound((m) => ({ ...m, [id]: { title: json.title, channel } }));
        })
        .catch(() => {
          // 못 찾으면 썸네일만 보인다
        });
    });
  }, [given]);
  const record = useMemo(() => {
    const ids = Object.keys(found);
    if (ids.length === 0) return given;
    const videos: Record<string, VideoMeta> = { ...(given.videos || {}) };
    VIDEO_ANSWER_KEYS.forEach((k) => {
      const id = extractYouTubeId(asText(given.answers[k]));
      if (id && found[id] && !(videos[k] && videos[k].id === id)) videos[k] = { id, ...found[id] };
    });
    return { ...given, videos };
  }, [given, found]);
  const segments = useMemo(() => buildRadioScript(record, past, older, record.publicId), [record, past, older]);
  // share Beat는 한 줄 방송에 넣지 않고, 끝난 뒤(done) 화면이 맡는다
  const plainBeats = useMemo(() => toBeats(segments).filter((b) => b.segments[0].kind !== "share"), [segments]);
  const finalBeat = plainBeats[plainBeats.length - 1];
  // 코너 사이마다 "잠시 후" 브리지를 끼운다(브리지의 corner는 다음 코너)
  const allBeats = useMemo(
    () => withBridges(plainBeats, CORNER_TITLES, record.publicId),
    [plainBeats, record.publicId]
  );
  const corners = useMemo(() => cornersOf(allBeats), [allBeats]);
  const answerSky = useMemo(() => skyFromAnswers(record.answers), [record.answers]);
  const plan = useMemo(
    () => photoPlan(record.photos, segments.filter((s) => isSceneLine(s.id)).length),
    [record.photos, segments]
  );
  const photos = useMemo(() => allPhotos(plan), [plan]);
  const songId = record.songVideoId || null;
  const pastLinks = useMemo(
    () =>
      [
        { year: 2025, id: record.previousPublicId },
        { year: 2024, id: record.olderPublicId },
      ].filter((p) => !!p.id),
    [record.previousPublicId, record.olderPublicId]
  );

  const [phase, setPhase] = useState<Phase>("pending");
  const [replayCorner, setReplayCorner] = useState<number | null>(null);
  const [run, setRun] = useState(0);
  const [idx, setIdx] = useState(0);
  const [taps, setTaps] = useState(0);
  const [arrived, setArrived] = useState<SkyMap>({});
  const [copied, setCopied] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  // 배경음: live에 처음 들어간 뒤로는 끝 화면까지 계속 붙어 있다
  const [songOn, setSongOn] = useState(false);
  const [songOk, setSongOk] = useState(true);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const songRef = useRef<SongHandle>(null);
  // 시작 연출(공유 친구): 0 없음, 1 주파수 맞추는 중, 2 빛이 모여드는 중
  const [tune, setTune] = useState<0 | 1 | 2>(0);
  // 방송 종료: 0 빛이 꺼짐, 1 ON AIR가 식음, 2 어둠과 「방송 종료」, 3 빛이 내려앉고 끝 화면이 올라옴
  const [signStep, setSignStep] = useState(0);
  const [doneEntry, setDoneEntry] = useState<DoneEntry>("plain");
  const [land, setLand] = useState<{ dx: number; dy: number } | null>(null);
  const [hidden, setHidden] = useState(false);
  const lastLightRef = useRef<HTMLElement>(null);
  const signLightRef = useRef<HTMLElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const placedRef = useRef<SkyMap>({}); // 날아가는 중인 빛까지 포함한 라디오 빛 자리
  const aliveRef = useRef(true);

  const beats = useMemo(
    () => (replayCorner === null ? allBeats : allBeats.filter((b) => b.corner === replayCorner)),
    [allBeats, replayCorner]
  );
  const current: Beat | undefined = beats[idx];

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  // 화면이 가려지면 브리지의 자동 넘김을 멈춘다
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // 마지막 장면에서 넘어왔으면 intro를 건너뛴다. StrictMode에서 두 번 돌아도 처음 정한 값을 지킨다.
  useEffect(() => {
    let fromFinale = false;
    let heard = false;
    try {
      if (window.sessionStorage.getItem(LIVE_KEY) === record.publicId) {
        fromFinale = true;
        window.sessionStorage.removeItem(LIVE_KEY);
      } else if (window.sessionStorage.getItem(DONE_KEY(record.publicId)) === "1") {
        heard = true;
      }
    } catch {
      // sessionStorage를 못 쓰면 intro부터 보여 준다
    }
    if (heard) setSongOn(true);
    setPhase((p) => (p !== "pending" ? p : fromFinale ? "live" : heard ? "done" : "intro"));
  }, [record.publicId]);

  // 끝 화면에 닿으면 기억해 둔다(예전 결과 보기 → 뒤로 가기 때 끝 화면으로)
  useEffect(() => {
    if (phase !== "done") return;
    try {
      window.sessionStorage.setItem(DONE_KEY(record.publicId), "1");
    } catch {
      // 못 쓰면 뒤로 왔을 때 처음부터 보일 뿐이다
    }
  }, [phase, record.publicId]);

  // 지금 Beat가 무대 가운데 오도록 줄 묶음 전체를 옮긴다(transform만)
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;
    const cur = track.querySelector<HTMLElement>("[data-cur]");
    if (!cur) return;
    const H = stage.clientHeight;
    let y = Math.round(H / 2 - (cur.offsetTop + cur.offsetHeight / 2));
    if (cur.hasAttribute("data-letter")) {
      // 편지: 또렷한 최근 줄 묶음을 가운데에 두되, 지금 줄이 아래로 넘치지 않게
      const top = track.querySelector<HTMLElement>("[data-crisp]") || cur;
      const bottom = cur.offsetTop + cur.offsetHeight;
      y = Math.round(Math.min(H / 2 - (top.offsetTop + bottom) / 2, H * 0.86 - bottom));
    }
    const first = track.dataset.placed !== "1";
    if (first) track.style.transition = "none";
    track.style.transform = `translate3d(0,${y}px,0)`;
    if (first) {
      void track.offsetHeight; // 첫 자리는 애니메이션 없이 잡는다
      track.style.transition = "";
      track.dataset.placed = "1";
    }
  }, []);

  useIsoLayoutEffect(() => {
    measure();
  }, [measure, idx, run, phase]);

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    ro.observe(track);
    return () => ro.disconnect();
  }, [measure, run, phase]);

  const launchLights = (beatIndex: number) => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track) return;
    const rr = root.getBoundingClientRect();
    const W = root.clientWidth;
    const H = root.clientHeight;
    track.querySelectorAll<HTMLElement>(`[data-beat="${beatIndex}"] [data-seg]`).forEach((el) => {
      const key = `radio-${el.dataset.seg}`;
      let point = placedRef.current[key];
      if (!point) {
        point = skyPointFor(key, { ...answerSky, ...placedRef.current });
        placedRef.current[key] = point;
      }
      const r = el.getBoundingClientRect();
      const from = { x: r.left - rr.left + r.width / 2, y: r.top - rr.top + r.height / 2 };
      flyToSky(root, from, { x: point.x * W, y: point.y * H }, reduced).then(() => {
        if (aliveRef.current) setArrived((m) => (m[key] ? m : { ...m, [key]: point }));
      });
    });
  };

  /** 편지 전체를 한꺼번에 빛 무리로 증발시켜 하늘에서 가장 큰 빛 하나로 모은다 */
  const launchLetter = () => {
    const root = rootRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!root || !track || !stage) return;
    const rr = root.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const W = root.clientWidth;
    const H = root.clientHeight;
    let point = placedRef.current[LETTER_LIGHT];
    if (!point) {
      point = skyPointFor(LETTER_LIGHT, { ...answerSky, ...placedRef.current });
      placedRef.current[LETTER_LIGHT] = point;
    }
    const to = { x: point.x * W, y: point.y * H };
    const landed = () => {
      if (aliveRef.current) setArrived((m) => (m[LETTER_LIGHT] ? m : { ...m, [LETTER_LIGHT]: point }));
    };
    let k = 0;
    track.querySelectorAll<HTMLElement>("[data-letter] [data-seg]").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < sr.top || r.top > sr.bottom) return; // 무대 밖(흐려져 올라간) 줄은 날리지 않는다
      [0.3, 0.7].forEach((fx) => {
        const from = { x: r.left - rr.left + r.width * fx, y: r.top - rr.top + r.height / 2 };
        const go = () => flyToSky(root, from, to, reduced).then(landed);
        if (reduced || k === 0) go();
        else timersRef.current.push(window.setTimeout(go, k * 90));
        k++;
      });
    });
    if (k === 0) landed();
  };

  const beginSignoff = () => {
    setSignStep(0);
    setLand(null);
    setDoneEntry(reduced ? "quick" : "rise");
    setPhase("signoff");
  };

  const advance = (auto = false) => {
    if (phase === "intro") {
      // 시작 연출 중 탭하면 건너뛴다
      if (tune > 0) {
        setTune(0);
        setPhase("live");
      }
      return;
    }
    if (phase === "signoff") {
      // 방송 종료 중 탭하면 바로 끝 화면
      if (signStep < 3) setDoneEntry("quick");
      setPhase("done");
      return;
    }
    if (phase !== "live" || !current) return;
    if (!auto) {
      // 소리가 막혀 있으면 이 탭(사용자 동작) 안에서 다시 켜 본다. 직접 끈 경우(muted)는 건드리지 않는다.
      if (blocked && !muted && songRef.current) songRef.current.retry();
      setTaps((t) => t + 1);
    }
    if (isBridge(current)) {
      // 브리지는 빛이 되지 않는다
    } else if (isLetterBeat(current)) {
      // 편지 줄은 쌓이기만 하고, 마지막 줄 다음 탭에 한꺼번에 증발한다
      if (!isLetterBeat(beats[idx + 1])) launchLetter();
    } else if (current !== finalBeat) {
      // 끝인사는 하늘로 날리지 않는다. 그 빛은 공유 버튼 옆에 남는 마지막 빛이 된다.
      launchLights(idx);
    }
    if (idx + 1 < beats.length) setIdx(idx + 1);
    else if (replayCorner === null) beginSignoff();
    else {
      setDoneEntry("plain");
      setPhase("done");
    }
  };
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  // 브리지: 코너 태그가 한 번 깜빡이고 1.2초 뒤 저절로 다음 줄로. 화면이 가려져 있으면 기다린다.
  useEffect(() => {
    if (phase !== "live" || !isBridge(current) || hidden) return;
    const t = window.setTimeout(() => advanceRef.current(true), BRIDGE_MS);
    return () => window.clearTimeout(t);
  }, [phase, current, hidden, run]);

  // 시작 연출: 주파수 맞추기(약 0.9초) → 빛이 모여듦(약 1.3초) → 첫 줄. 전체 3초 이내.
  useEffect(() => {
    if (phase !== "intro" || tune === 0) return;
    const ms = tune === 1 ? (reduced ? 300 : 900) : reduced ? 400 : 1300;
    const t = window.setTimeout(() => {
      if (tune === 1) setTune(2);
      else {
        setTune(0);
        setPhase("live");
      }
    }, ms);
    return () => window.clearTimeout(t);
  }, [phase, tune, reduced]);

  // 방송 종료 장면: 빛이 꺼짐 → ON AIR가 식음 → 2초 어둠 → 빛이 공유 버튼 자리로 → 끝 화면. 동작 줄이기는 1초 페이드.
  useEffect(() => {
    if (phase !== "signoff") return;
    const ts: number[] = [];
    const at = (ms: number, fn: () => void) => ts.push(window.setTimeout(fn, ms));
    if (reduced) at(1000, () => setPhase("done"));
    else {
      at(1300, () => setSignStep(1));
      at(2300, () => setSignStep(2));
      at(4300, () => setSignStep(3));
      at(6000, () => setPhase("done"));
    }
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [phase, reduced]);

  // 마지막 빛이 앉을 자리: 막 붙은(아직 투명한) 끝 화면의 공유 버튼 옆 빛
  useIsoLayoutEffect(() => {
    if (phase !== "signoff" || signStep !== 3 || reduced) return;
    const target = lastLightRef.current;
    const light = signLightRef.current;
    const root = rootRef.current;
    if (!target || !light || !root) return;
    const t = target.getBoundingClientRect();
    const l = light.getBoundingClientRect();
    let lift = 0;
    const done = doneRef.current;
    if (done && typeof DOMMatrixReadOnly !== "undefined") {
      const tf = window.getComputedStyle(done).transform;
      if (tf && tf !== "none") lift = new DOMMatrixReadOnly(tf).m42;
    }
    const H = root.clientHeight;
    // 끝 화면이 길어 공유 버튼이 화면 아래에 있으면 화면 안쪽 끝에 앉는다
    const ty = Math.max(70, Math.min(H - 40, t.top + t.height / 2 - lift));
    setLand({ dx: Math.round(t.left + t.width / 2 - (l.left + l.width / 2)), dy: Math.round(ty - (l.top + l.height / 2)) });
  }, [phase, signStep, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      const a = document.activeElement as HTMLElement | null;
      if (a && a.closest && a.closest("button, a, input, textarea, select, iframe")) return;
      e.preventDefault();
      advanceRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (phase === "live") setSongOn(true);
  }, [phase]);

  const unmuteSong = () => {
    if (songRef.current) songRef.current.setMuted(false);
    setMuted(false);
    setBlocked(false);
  };
  const toggleSound = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.blur();
    if (muted || blocked) unmuteSong();
    else {
      if (songRef.current) songRef.current.setMuted(true);
      setMuted(true);
    }
  };

  /** corner가 null이면 처음부터 전체를 다시 흘린다. 하늘의 빛은 그대로 둔다. */
  const startReplay = (corner: number | null) => {
    setSignStep(0);
    setLand(null);
    setReplayCorner(corner);
    setIdx(0);
    setRun((r) => r + 1);
    setPhase("live");
  };

  const share = async (e: React.MouseEvent) => {
    e.stopPropagation();
    // 긴 배포 주소로 들어온 사람도 짧은 대표 주소로 공유한다
    const url = `${SITE_URL}/river/ending_credit/${encodeURIComponent(record.publicId)}`;
    try {
      if (navigator.share) await navigator.share({ title: "Adieu FM", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // 사용자가 공유를 취소한 경우
    }
  };

  const lights: SkyLight[] = useMemo(() => {
    const out: SkyLight[] = Object.keys(answerSky).map((k) => ({ key: k, ...answerSky[k], look: "normal", born: false }));
    Object.keys(arrived).forEach((k) =>
      out.push({
        key: k,
        ...arrived[k],
        look: k === LETTER_LIGHT ? "big" : lightStyleFor(k.slice("radio-".length)),
        born: true,
      })
    );
    return out;
  }, [answerSky, arrived]);
  /** 방송 중에 생긴 빛 자리(기념 카드용) */
  const broadcastPoints = useMemo(() => Object.keys(arrived).map((k) => arrived[k]), [arrived]);

  // 영상을 열면 배경음을 끈다(두 소리가 겹치지 않게). 다시 켜는 건 🔊 버튼.
  const openVideo = () => {
    if (songRef.current && !muted) {
      songRef.current.setMuted(true);
      setMuted(true);
    }
  };

  const renderLine = (s: Segment, withPhoto: boolean, active: boolean) => {
    if (s.kind === "player") {
      return (
        <>
          <p className={styles.songLabel}>신청곡</p>
          <p data-seg={s.id} className={styles.song}>
            {s.title}
          </p>
          {s.videoId && songOk && <p className={styles.nowPlaying}>지금 흐르는 곡이에요</p>}
        </>
      );
    }
    if (s.kind !== "line") return null;
    if (s.rank) {
      const first = s.rank.n === 1;
      return (
        <div className={cx(styles.rank, first && styles.rankFirst)}>
          <p className={styles.rankLabel}>{s.rank.n}위</p>
          <p data-seg={s.id} className={styles.rankName} aria-label={`${s.rank.n}위, ${s.rank.name}`}>
            {first ? `「${s.rank.name}」` : s.rank.name}
          </p>
          {s.rank.aside && <p className={styles.rankAside}>{s.rank.aside}</p>}
        </div>
      );
    }
    const video = s.video;
    return (
      <>
        <p data-seg={s.id} className={styles.line}>
          {s.quoted ? <span className={styles.quote}>{s.text}</span> : <Quoted text={s.text} />}
        </p>
        {s.items && (
          <ul className={styles.items}>
            {s.items.map((item, k) => (
              <li key={k} className={styles.item} style={{ animationDelay: `${reduced ? 0 : 350 + k * 300}ms` }}>
                <span className={styles.quote}>{item}</span>
              </li>
            ))}
          </ul>
        )}
        {video && (
          <VideoCard
            id={video.id}
            title={video.title || (found[video.id] && found[video.id].title)}
            channel={video.channel || (found[video.id] && found[video.id].channel)}
            active={active}
            onOpen={openVideo}
          />
        )}
        {withPhoto && s.id === "1-3" && plan.main && (
          <Polaroid src={plan.main} size="large" tilt={-3} delay={reduced ? 0 : 700} className={styles.mainPhoto} />
        )}
      </>
    );
  };

  const hasScenes = (b: Beat) => !isBridge(b) && plan.scenes.length > 0 && isSceneLine(b.segments[0].id);
  // 더미 한 줄은 5장까지. 줄 폭이 약 320px을 넘지 않게 겹침을 정한다(카드 폭 약 104px, 드러난 폭 44px 이상).
  const perRow = photos.length <= 5 ? photos.length : Math.ceil(photos.length / Math.ceil(photos.length / 5));
  const pileRows: number[][] = [];
  photos.forEach((_, k) => {
    if (k % perRow === 0) pileRows.push([]);
    pileRows[pileRows.length - 1].push(k);
  });

  const letterNow = isLetterBeat(current);
  const renderBeat = (b: Beat, i: number) => {
    const isCur = i === idx;
    if (isBridge(b)) {
      return (
        <div
          key={i}
          data-beat={i}
          data-cur={isCur ? "" : undefined}
          className={cx(styles.beat, styles.bridgeBeat, isCur && styles.cur)}
          aria-hidden={!isCur}
        >
          <p className={styles.bridge}>{b.bridge}</p>
        </div>
      );
    }
    const letter = isLetterBeat(b);
    // 편지 줄은 쌓인다: 최근 4줄만 또렷하고 위쪽은 흐려진다. 편지가 끝나면 모두 사라진다(빛이 되어).
    const crisp = letter && letterNow && idx - i < 4;
    let role = "";
    if (isCur) role = styles.cur;
    else if (letter) role = letterNow ? (crisp ? styles.letterKeep : styles.letterOld) : "";
    else if (i === idx - 1) role = styles.prev;
    return (
      <div
        key={i}
        data-beat={i}
        data-cur={isCur ? "" : undefined}
        data-letter={letter ? "" : undefined}
        data-crisp={crisp ? "" : undefined}
        className={cx(styles.beat, letter && styles.letterBeat, role)}
        aria-hidden={!isCur}
      >
        {b.segments.length > 1 || hasScenes(b) ? (
          <ul className={cx(styles.list, hasScenes(b) && styles.withScenes)}>
            {b.segments.map((s, k) => {
              const scene = hasScenes(b) ? plan.scenes[k] : undefined;
              const delay = reduced ? 0 : k * 450;
              return (
                <li key={s.id} className={styles.item} style={{ animationDelay: `${delay}ms` }}>
                  {renderLine(s, false, isCur)}
                  {scene && <Polaroid src={scene} size="small" tilt={k % 2 ? 5 : -5} delay={delay + (reduced ? 0 : 250)} />}
                </li>
              );
            })}
          </ul>
        ) : (
          renderLine(b.segments[0], true, isCur)
        )}
      </div>
    );
  };

  const isLive = phase === "live";
  const signing = phase === "signoff";
  const cornerNo = current ? corners.indexOf(current.corner) + 1 : 0;
  const introText = record.name ? `오늘 사연은 ${record.name} 님이 보내 주셨어요` : "오늘 사연이 도착했어요";
  const letterMode = isLive && !!current && current.corner === LETTER_CORNER;
  const skyMode: SkyMode =
    phase === "pending" ? "hold" : phase === "intro" ? (tune === 2 ? "gather" : "away") : isLive ? "on" : "gone";
  const signDark = signing && (reduced || signStep >= 2);
  const showDone = phase === "done" || (signing && signStep >= 3);
  const topOn = isLive || phase === "done" || (signing && (reduced || signStep < 2));
  const badgeOn = isLive || (signing && signStep === 0 && !reduced);

  return (
    <div
      ref={rootRef}
      className={cx(styles.root, reduced && styles.reduced, letterMode && styles.letterMode)}
      onClick={() => advance()}
    >
      <RadioSky
        image={PHOTO_CHAPTER.image}
        lights={lights}
        mode={skyMode}
        amber={isLive && !!current && current.corner === 8}
        hush={letterMode}
        dark={signDark}
        reduced={reduced}
      />

      <header className={cx(styles.top, topOn && styles.topOn)}>
        <span className={styles.brand}>
          Adieu FM <b>20.26</b>
        </span>
        <span className={styles.topRight}>
          {songOn && songId && songOk && (
            <button
              type="button"
              className={styles.soundBtn}
              aria-label={muted || blocked ? "소리 켜기" : "소리 끄기"}
              onClick={toggleSound}
            >
              {muted || blocked ? "🔇" : "🔊"}
            </button>
          )}
          <OnAir on={badgeOn} />
        </span>
      </header>
      {(isLive || signing) && current && (
        <div className={cx(styles.cornerBar, !isLive && styles.cornerBarOff)}>
          <p key={current.corner} className={styles.cornerTag}>
            <span className={isBridge(current) ? styles.tagBlink : undefined}>
              {cornerNo} / {corners.length} · {CORNER_TITLES[current.corner]}
            </span>
          </p>
          {/* 주파수 다이얼: 코너 수만큼 눈금, 바늘은 코너마다 한 칸씩 */}
          <div className={styles.dial} style={{ width: DIAL_W }} aria-hidden>
            {corners.map((c, k) => (
              <i key={c} className={styles.tick} style={{ left: dialX(k, corners.length, DIAL_W) }} />
            ))}
            <i
              className={styles.needle}
              style={{ transform: `translate3d(${dialX(cornerNo - 1, corners.length, DIAL_W)}px,0,0)` }}
            />
          </div>
        </div>
      )}

      {phase !== "pending" && phase !== "intro" && (
        <div ref={stageRef} className={cx(styles.stage, !isLive && styles.stageHidden)}>
          <div key={run} ref={trackRef} className={styles.track} aria-live="polite">
            {beats.slice(0, idx + 1).map(renderBeat)}
          </div>
        </div>
      )}

      {phase !== "pending" && (
        <div className={cx(styles.intro, phase === "intro" && styles.introOn)} aria-hidden={phase !== "intro"}>
          <OnAir on={isLive || tune > 0} />
          <div className={styles.introBrand}>
            Adieu FM <TuneFreq start={tune > 0 || isLive} reduced={reduced} />
          </div>
          <p className={styles.introFrom}>{introText}</p>
          <button
            type="button"
            className={cx(styles.button, styles.introButton, tune > 0 && styles.introButtonOff)}
            tabIndex={phase === "intro" && tune === 0 ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur(); // 이어서 Space/Enter로 넘길 수 있게
              if (tune > 0) return;
              setSongOn(true); // 이 클릭 안에서 배경음 플레이어를 붙인다
              setTune(1); // 주파수 맞추기 → 빛이 모여듦 → 첫 줄
            }}
          >
            방송 듣기
          </button>
        </div>
      )}

      <p className={cx(styles.hint, !(isLive && taps < HINT_TAPS) && styles.hintOff)}>화면을 탭하면 다음 이야기로 넘어가요</p>

      {signing && (
        <div
          className={cx(
            styles.signoff,
            (reduced || signStep >= 2) && styles.signoffOn,
            signStep >= 3 && !reduced && styles.signoffLand
          )}
        >
          <i
            ref={signLightRef}
            className={styles.signLight}
            style={land ? { transform: `translate3d(${land.dx}px,${land.dy}px,0)` } : undefined}
            aria-hidden
          />
          <p className={styles.signText} role="status">
            — 방송 종료 —
          </p>
        </div>
      )}

      {showDone && (
        <div
          ref={doneRef}
          className={cx(
            styles.done,
            doneEntry === "rise" && styles.doneRise,
            doneEntry === "quick" && styles.doneQuick,
            signing && styles.doneInert
          )}
        >
          <div className={styles.doneInner}>
            <button
              type="button"
              className={cx(styles.button, styles.restart)}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                startReplay(null);
              }}
            >
              처음부터 다시 듣기
            </button>
            <p className={styles.caption}>코너 다시 듣기</p>
            <div className={styles.corners}>
              {corners.map((c, k) => (
                <button
                  key={c}
                  type="button"
                  className={styles.cornerBtn}
                  style={{ animationDelay: `${reduced ? 0 : 1300 + k * 90}ms` }}
                  aria-label={`${CORNER_TITLES[c]} 다시 듣기`}
                  onClick={(e) => {
                    e.stopPropagation();
                    startReplay(c);
                  }}
                >
                  <i className={styles.cornerLight} aria-hidden />
                  <span>{CORNER_TITLES[c]}</span>
                </button>
              ))}
            </div>
            {photos.length > 0 && (
              <div className={styles.pile}>
                {pileRows.map((row, r) => {
                  const step = row.length > 1 ? Math.min(70, (320 - 104) / (row.length - 1)) : 0;
                  return (
                    <div key={r} className={styles.pileRow}>
                      {row.map((k, j) => (
                        <button
                          key={`${k}-${photos[k]}`}
                          type="button"
                          className={styles.pileBtn}
                          style={j > 0 ? { marginLeft: Math.round(step - 104) } : undefined}
                          aria-label={`사진 ${k + 1} / ${photos.length} 크게 보기`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewer(k);
                          }}
                        >
                          <Polaroid
                            src={photos[k]}
                            size="pile"
                            tilt={PILE_TILTS[k % PILE_TILTS.length]}
                            delay={reduced ? 0 : 1800 + k * 160}
                          />
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
            <div className={styles.shareRow}>
              <button type="button" className={styles.button} onClick={share}>
                {copied ? "링크를 복사했어요" : "이 방송 친구에게 들려주기"}
              </button>
              <i ref={lastLightRef} className={styles.lastLight} aria-hidden />
            </div>
            {/* 기념 카드는 공유 버튼 아래: 공유 버튼과 마지막 빛이 끝 화면 첫 화면 안에 남게 */}
            <KeepsakeCard record={record} skyPoints={broadcastPoints} />
            {pastLinks.length > 0 && (
              <div className={styles.pastLinks}>
                {pastLinks.map((p) => (
                  // 예전 결과 화면은 같은 주소 틀(/river/ending_credit/[id])을 쓰므로 새로 불러오는 보통 링크로 연다
                  // eslint-disable-next-line @next/next/no-html-link-for-pages
                  <a
                    key={p.year}
                    href={endingCreditHref(p.id)}
                    className={styles.again}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {p.year}년의 나 보기
                  </a>
                ))}
              </div>
            )}
            <Link href="/" className={styles.again} onClick={(e) => e.stopPropagation()}>
              나도 사연 보내기
            </Link>
          </div>
        </div>
      )}

      {songOn && songId && songOk && (
        <BackgroundSong
          ref={songRef}
          videoId={songId}
          forceBlocked={bgmDebug === "blocked"}
          onBlocked={() => setBlocked(true)}
          onPlaying={() => setBlocked(false)}
          onUnavailable={() => setSongOk(false)}
        />
      )}
      {songOn && songId && songOk && blocked && !muted && (
        <button
          type="button"
          className={styles.soundChip}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            unmuteSong();
          }}
        >
          🔇 소리 켜기
        </button>
      )}

      {viewer !== null && photos.length > 0 && (
        <PhotoViewer
          photos={photos}
          index={Math.min(viewer, photos.length - 1)}
          reduced={reduced}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}
