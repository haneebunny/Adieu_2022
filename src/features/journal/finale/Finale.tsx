import { useEffect, useRef, useState } from "react";
import type { SkyPoint } from "../sky/skyStore";

type Props = { image: string; name: string; points: SkyPoint[]; reduced: boolean; onEnd: () => void };
type Part = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; seed: number; spark: boolean };

// 배경 그림은 이 밝기로 한 번만 정하고, 어두워지는 정도는 검은 덮개의 opacity로만 바꾼다(매 프레임 filter를 바꾸지 않기)
const BG_BRIGHT = 0.45;
const dimFor = (brightness: number) => String(1 - brightness / BG_BRIGHT);

// 화면이 가려지면 멈췄다가, 가려진 시간만큼 미뤄서 다시 거는 타이머 묶음
function pausableTimers() {
  type Job = { due: number; fn: () => void; id: ReturnType<typeof setTimeout> };
  const jobs: Job[] = [];
  const arm = (j: Job) => {
    j.id = setTimeout(() => {
      jobs.splice(jobs.indexOf(j), 1);
      j.fn();
    }, Math.max(0, j.due - performance.now()));
  };
  return {
    add(delay: number, fn: () => void) {
      const j: Job = { due: performance.now() + delay, fn, id: undefined as unknown as ReturnType<typeof setTimeout> };
      jobs.push(j);
      arm(j);
    },
    pause() {
      jobs.forEach((j) => clearTimeout(j.id));
    },
    resume(shift: number) {
      jobs.forEach((j) => {
        j.due += shift;
        arm(j);
      });
    },
    clear() {
      jobs.forEach((j) => clearTimeout(j.id));
      jobs.length = 0;
    },
  };
}

export default function Finale({ image, name, points, reduced, onEnd }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const warmRef = useRef<HTMLDivElement>(null);
  const [onAir, setOnAir] = useState(false);
  const [lamp, setLamp] = useState(false);
  const endRef = useRef(onEnd);
  endRef.current = onEnd; // 부모가 새 함수를 넘겨도 애니메이션을 다시 시작하지 않도록 참조로만 쓴다

  useEffect(() => {
    const timers = pausableTimers();
    let raf = 0;
    let t0 = performance.now();
    let frame: ((now: number) => void) | null = null;
    let hiddenAt = 0;
    const onVisibility = () => {
      const now = performance.now();
      if (document.hidden) {
        if (hiddenAt) return;
        hiddenAt = now;
        cancelAnimationFrame(raf);
        timers.pause();
      } else {
        if (!hiddenAt) return;
        const shift = now - hiddenAt;
        hiddenAt = 0;
        t0 += shift;
        timers.resume(shift);
        if (frame) raf = requestAnimationFrame(frame);
      }
    };
    const listen = () => {
      document.addEventListener("visibilitychange", onVisibility);
      if (document.hidden) onVisibility();
      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        cancelAnimationFrame(raf);
        timers.clear();
      };
    };
    if (reduced) {
      setOnAir(true);
      setLamp(true);
      timers.add(2000, () => endRef.current());
      return listen();
    }
    const root = rootRef.current!;
    const cv = cvRef.current!;
    const dim = dimRef.current!;
    const warmEl = warmRef.current!;
    const W = root.clientWidth;
    const H = root.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr;
    cv.height = H * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.scale(dpr, dpr);
    const pts = points.slice();
    while (pts.length < 5) pts.push({ x: 0.15 + Math.random() * 0.7, y: 0.06 + Math.random() * 0.14 });
    const stars = pts.map((p) => ({ sx: p.x * W, sy: p.y * H, d: Math.random() * 500, hist: [] as [number, number][] }));
    const parts: Part[] = [];
    const glow = (x: number, y: number, r: number, a: number, col: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    };
    const emit = (x: number, y: number, n: number, spread: number, up: number) => {
      for (let i = 0; i < n && parts.length < 400; i++)
        parts.push({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.5, vx: (Math.random() - 0.5) * 0.9, vy: -(up * (0.6 + Math.random())), life: 0, max: 40 + Math.random() * 50, size: 3 + Math.random() * 7, seed: Math.random() * 10, spark: Math.random() < 0.12 });
    };
    const fireColor = (k: number) => {
      if (k < 0.25) return `255,${(245 - k * 200) | 0},${(200 - k * 600) | 0}`;
      if (k < 0.6) return `255,${(195 - (k - 0.25) * 250) | 0},40`;
      return `${(255 - (k - 0.6) * 200) | 0},${(108 - (k - 0.6) * 150) | 0},20`;
    };
    const stepParts = (now: number) => {
      ctx.globalCompositeOperation = "lighter";
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life++;
        const k = p.life / p.max;
        if (k >= 1) {
          parts.splice(i, 1);
          continue;
        }
        p.vx += Math.sin(now / 180 + p.seed + p.y / 40) * 0.06;
        p.vy -= 0.025;
        p.x += p.vx;
        p.y += p.vy;
        if (p.spark) glow(p.x, p.y, 2.2, 1 - k, "255,230,160");
        else glow(p.x, p.y, p.size * (1 - k * 0.55) * 2.2, (1 - k) * 0.55, fireColor(k));
      }
      ctx.globalCompositeOperation = "source-over";
    };
    const cx = W / 2;
    const cy = H * 0.46;
    t0 = performance.now();
    let lit = false;
    const f = (now: number) => {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      if (t < 2600) {
        ctx.globalCompositeOperation = "lighter";
        stars.forEach((s) => {
          const k = Math.max(0, Math.min(1, (t - s.d) / 2000));
          const e = k * k * (3 - 2 * k);
          const sw = Math.sin(k * Math.PI) * 40 * (s.sx < cx ? -1 : 1);
          const x = s.sx + (cx - s.sx) * e + sw;
          const y = s.sy + (cy - s.sy) * e;
          glow(x, y, 10, 0.6, "255,220,130");
          glow(x, y, 2.4, 1, "255,250,225");
          if (k > 0 && k < 1) {
            s.hist.push([x, y]);
            if (s.hist.length > 9) s.hist.shift();
            s.hist.forEach((h, hi) => glow(h[0], h[1], 4 + hi * 0.4, 0.05 + hi * 0.03, "255,215,130"));
          }
        });
        const m = Math.max(0, (t - 1400) / 1200);
        if (m > 0) glow(cx, cy, 10 + m * 36, 0.55 * m, "255,215,120");
        ctx.globalCompositeOperation = "source-over";
        stepParts(now);
        dim.style.opacity = dimFor(0.32 - 0.12 * Math.min(1, t / 2600));
      } else if (t < 4200) {
        const u = (t - 2600) / 1600;
        const pul = 1 + Math.sin(u * Math.PI * 5) * 0.12 * u;
        ctx.globalCompositeOperation = "lighter";
        glow(cx, cy, (46 + u * 20) * pul, 0.75, "255,200,90");
        glow(cx, cy, 14 * pul, 1, "255,250,230");
        ctx.globalCompositeOperation = "source-over";
        emit(cx, cy, Math.floor(2 + u * 7), 16 + u * 20, 1 + u * 1.2);
        stepParts(now);
      } else if (t < 7200) {
        const v = (t - 4200) / 3000;
        const y = cy - (cy + 120) * v * v;
        ctx.globalCompositeOperation = "lighter";
        glow(cx, y, 70 + v * 40, 0.6, "255,170,60");
        glow(cx, y, 16, 1, "255,248,220");
        ctx.globalCompositeOperation = "source-over";
        emit(cx, y + 10, 12, 26 + v * 30, 1.6 + v * 2.5);
        stepParts(now);
        const warm = Math.min(1, v * 1.4);
        ctx.fillStyle = `rgba(255,120,40,${0.16 * warm})`;
        ctx.fillRect(0, 0, W, H);
        dim.style.opacity = dimFor(0.2 + 0.25 * warm);
        warmEl.style.opacity = String(0.15 * warm);
      } else if (t < 9000) {
        const w = (t - 7200) / 1800;
        stepParts(now);
        ctx.fillStyle = `rgba(0,0,0,${0.55 * w})`;
        ctx.fillRect(0, 0, W, H);
        dim.style.opacity = dimFor(0.45 - 0.37 * w);
        warmEl.style.opacity = "0";
        if (Math.random() < 0.5) emit(Math.random() * W, -10, 1, 4, -0.2);
      } else {
        stepParts(now);
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(0, 0, W, H);
        if (!lit) {
          lit = true;
          setOnAir(true);
          timers.add(300, () => setLamp(true));
          timers.add(420, () => setLamp(false));
          timers.add(560, () => setLamp(true));
          timers.add(2600, () => endRef.current());
        }
      }
      raf = requestAnimationFrame(f);
    };
    frame = f;
    raf = requestAnimationFrame(f);
    return listen();
  }, [points, reduced]);

  return (
    <div ref={rootRef} style={{ position: "relative", width: "100%", height: "100dvh", overflow: "hidden", background: "#070605" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${image})`, backgroundSize: "cover", backgroundPosition: "center", filter: `brightness(${BG_BRIGHT}) saturate(.85)` }} />
      {/* 타오를 때의 따뜻한 빛(예전 sepia·saturate 대신) */}
      <div ref={warmRef} style={{ position: "absolute", inset: 0, background: "#ffa860", mixBlendMode: "soft-light", opacity: 0 }} />
      <div ref={dimRef} style={{ position: "absolute", inset: 0, background: "#000", opacity: dimFor(0.32) }} />
      <canvas ref={cvRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", top: "36%", left: 0, right: 0, textAlign: "center", opacity: onAir ? 1 : 0, transition: "opacity 1.2s" }}>
        <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 4, fontSize: 12, fontWeight: 700, letterSpacing: ".12em", background: lamp ? "#e0262b" : "#3a1010", color: lamp ? "#fff" : "#7a4a4a", boxShadow: lamp ? "0 0 18px 4px rgba(255,60,60,.55)" : "none" }}>
          ON AIR
        </span>
        <div style={{ fontFamily: "'Nanum Myeongjo', serif", fontWeight: 800, fontSize: 30, color: "#f3e6c8", marginTop: 16, letterSpacing: ".06em" }}>
          Adieu FM <b style={{ color: "#ffcc66" }}>20.26</b>
        </div>
        <div style={{ fontSize: 12, color: "rgba(243,230,200,.7)", marginTop: 10 }}>오늘 사연은 {name} 님이 보내 주셨어요</div>
      </div>
    </div>
  );
}
