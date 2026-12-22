import { diffInput, joinsPrevious, splitWords } from "./glyphs";
import { catchUpCount, glyphDuration, NB, Rect, revealPercent, springParams, strokeCount, strokeTarget, travelTime, WriteSpeed } from "./motion";
import { SpringState, stepSpring } from "./spring";

type Job = {
  g: HTMLElement; speed: WriteSpeed; from: number | null; onDone?: () => void;
  r?: Rect; t0?: number; dur?: number; pre?: number; strokes?: number; ph?: number;
};
type Spark = { el: HTMLElement; life: number; x: number; y: number; vx: number; vy: number };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function makeGlyph(ch: string): HTMLElement {
  const g = document.createElement("span");
  g.className = "j-g";
  g.textContent = ch;
  return g;
}

function buildGlyphs(container: HTMLElement, text: string): HTMLElement[] {
  const out: HTMLElement[] = [];
  splitWords(text).forEach((word) => {
    const w = document.createElement("span");
    w.className = "j-w";
    word.forEach((ch) => {
      const g = makeGlyph(ch);
      w.appendChild(g);
      out.push(g);
    });
    container.appendChild(w);
  });
  return out;
}

/** 쓰기를 멈췄을 때 반딧불이 마지막 글자에서 떨어져 앉는 거리(px) */
const CARET_GAP = 14;
/** 글자를 쓰는 동안 반딧불을 그리는 위치만 오른쪽으로 비켜 둔다(px). 잉크가 번지는 계산은 그대로다. */
const WRITE_NUDGE = 6;

export class InkWriter {
  private root: HTMLElement;
  private reduced: boolean;
  private ff: HTMLElement;
  private trail: HTMLElement[] = [];
  private sparks: Spark[] = [];
  private s: SpringState = { x: 0, y: 0, vx: 0, vy: 0 };
  private lift = 22;
  private vis = 0;
  private tx = 0;
  private nudge = 0;
  private ty = 0;
  private tl = 22;
  private tvis = 0;
  private hist: [number, number][] = [];
  private jobs: Job[] = [];
  private job: Job | null = null;
  private mode: "away" | "caret" | "script" = "away";
  private display: HTMLElement | null = null;
  private prev = new WeakMap<HTMLElement, string>();
  private raf = 0;
  private last = 0;
  private onVisibility = () => (document.hidden ? this.stop() : this.start());

  constructor(root: HTMLElement, opts: { reducedMotion: boolean }) {
    this.root = root;
    this.reduced = opts.reducedMotion;
    this.ff = document.createElement("i");
    this.ff.className = "j-ff";
    root.appendChild(this.ff);
    for (let i = 0; i < 10; i++) {
      const d = document.createElement("i");
      d.className = "j-dot";
      root.appendChild(d);
      this.trail.push(d);
    }
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("i");
      d.className = "j-dot";
      root.appendChild(d);
      this.sparks.push({ el: d, life: 0, x: 0, y: 0, vx: 0, vy: 0 });
    }
    document.addEventListener("visibilitychange", this.onVisibility);
    if (!this.reduced) this.start();
  }

  rel(el: Element): Rect {
    const pr = this.root.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { l: r.left - pr.left, t: r.top - pr.top, w: r.width, h: r.height };
  }

  /** 질문·반응 문구를 반딧불이 쓴다. 다 쓰면 resolve. */
  write(container: HTMLElement, text: string): Promise<void> {
    const glyphs = buildGlyphs(container, text);
    if (!glyphs.length) return Promise.resolve();
    if (this.reduced) {
      glyphs.forEach((g) => g.classList.add("j-done", "j-dry", "j-fade"));
      return wait(300);
    }
    if (this.vis < 0.05) {
      const r = this.rel(glyphs[0]);
      this.s = { x: r.l + 80, y: r.t - 30, vx: 0, vy: 0 };
      this.lift = 26;
    }
    this.mode = "script";
    return new Promise((resolve) => {
      glyphs.forEach((g, i) =>
        this.jobs.push({ g, speed: "script", from: null, onDone: i === glyphs.length - 1 ? () => resolve() : undefined })
      );
    });
  }

  /** 이미 쓴 답을 애니메이션 없이 보여 준다(다시 열었을 때). */
  showStatic(container: HTMLElement, text: string): void {
    container.innerHTML = "";
    buildGlyphs(container, text).forEach((g) => g.classList.add("j-done", "j-dry"));
    this.prev.set(container, text);
  }

  /** 입력값이 바뀔 때 호출. 달라진 글자부터 다시 만들고 반딧불이 쓴다. */
  syncInput(display: HTMLElement, value: string): void {
    const prev = this.prev.get(display) || "";
    const { keep, added, imeSwap } = diffInput(prev, value);
    const glyphs = Array.from(display.querySelectorAll<HTMLElement>(".j-g"));
    glyphs.slice(keep).forEach((g) => {
      this.jobs = this.jobs.filter((j) => j.g !== g);
      if (this.job && this.job.g === g) this.job = null;
      g.remove();
    });
    display.querySelectorAll(".j-w").forEach((w) => {
      if (!w.children.length) w.remove();
    });
    this.prev.set(display, value);
    added.forEach((ch, idx) => {
      const all = display.querySelectorAll<HTMLElement>(".j-g");
      const lastG = all[all.length - 1];
      const g = makeGlyph(ch);
      if (lastG && joinsPrevious(lastG.textContent || undefined, ch)) lastG.parentElement!.appendChild(g);
      else {
        const w = document.createElement("span");
        w.className = "j-w";
        w.appendChild(g);
        display.appendChild(w);
      }
      if (this.reduced) g.classList.add("j-done", "j-dry", "j-fade");
      else this.jobs.push({ g, speed: "typing", from: imeSwap && idx === 0 ? 35 : null });
    });
    if (!this.reduced) this.catchUp();
    this.display = display;
    this.mode = "caret";
  }

  focus(display: HTMLElement): void {
    this.display = display;
    this.mode = "caret";
    if (this.vis < 0.05 && !this.reduced) {
      const c = this.caretPoint();
      if (c) this.s = { x: c.x + 40, y: c.y - 24, vx: 0, vy: 0 };
      this.lift = 22;
    }
  }

  away(): void {
    this.mode = "away";
  }

  clear(): void {
    this.jobs = [];
    this.job = null;
  }

  destroy(): void {
    this.stop();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.ff.remove();
    this.trail.forEach((t) => t.remove());
    this.sparks.forEach((s) => s.el.remove());
  }

  private start() {
    if (this.raf || this.reduced) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private caretPoint(): { x: number; y: number } | null {
    if (!this.display) return null;
    const gs = this.display.querySelectorAll(".j-g");
    if (!gs.length) {
      const a = this.rel(this.display);
      return { x: a.l + 6, y: a.t + 18 };
    }
    const r = this.rel(gs[gs.length - 1]);
    // 마지막 글자를 가리지 않게 조금 오른쪽에서 쉰다
    return { x: r.l + r.w + CARET_GAP, y: r.t + r.h * 0.62 };
  }

  private startJob(now: number) {
    const job = this.jobs.shift();
    this.job = job || null;
    if (!job) return;
    job.r = this.rel(job.g);
    job.t0 = now;
    const ch = job.g.textContent || "";
    job.dur = glyphDuration(ch, job.speed);
    job.strokes = strokeCount(ch);
    job.ph = Math.random() * 6;
    const gap = Math.hypot(this.s.x - job.r.l, this.s.y - (job.r.t + job.r.h * 0.62));
    job.pre = travelTime(gap, job.speed);
    if (ch !== NB) {
      job.g.classList.add("j-active");
      job.g.style.setProperty("--p", String(job.from != null ? job.from : -10));
    }
  }

  /** 입력 글자가 너무 밀리면(붙여넣기) 끝의 몇 글자만 남기고 바로 마른 글자로 끝낸다. */
  private catchUp() {
    const backlog = (this.job && this.job.speed === "typing" ? [this.job] : []).concat(this.jobs.filter((j) => j.speed === "typing"));
    const done = backlog.slice(0, catchUpCount(backlog.length));
    if (!done.length) return;
    done.forEach((j) => {
      j.g.classList.remove("j-active");
      j.g.style.removeProperty("--p");
      j.g.classList.add("j-done", "j-dry");
    });
    this.jobs = this.jobs.filter((j) => done.indexOf(j) < 0);
    if (this.job && done.indexOf(this.job) >= 0) this.job = null;
  }

  private finish(g: HTMLElement) {
    g.classList.remove("j-active");
    g.classList.add("j-done");
    g.style.removeProperty("--p");
    setTimeout(() => g.classList.add("j-dry"), 260);
  }

  private tick = (now: number) => {
    const dt = Math.min(50, now - this.last);
    this.last = now;
    if (!this.job && this.jobs.length) this.startJob(now);
    const job = this.job;
    let touching = false;
    if (job) {
      const r = job.r!;
      const el = now - job.t0!;
      const ch = job.g.textContent || "";
      if (el < job.pre!) {
        this.tx = r.l;
        this.ty = r.t + r.h * 0.62;
        this.tl = Math.max(6, this.tl);
      } else {
        touching = true;
        const u = Math.min(1, (el - job.pre!) / job.dur!);
        if (ch === NB) {
          this.tx = r.l + r.w * u;
          this.ty = r.t + r.h * 0.62;
          this.tl = 6;
        } else {
          const t = strokeTarget(r, u, job.strokes!, job.ph!);
          this.tx = t.x;
          this.ty = t.y;
          this.tl = t.lift;
          job.g.style.setProperty("--p", revealPercent(this.s.x, r, u).toFixed(1));
        }
        if (u >= 1) {
          if (ch !== NB) this.finish(job.g);
          else job.g.classList.add("j-done");
          this.job = null;
          if (job.onDone) job.onDone();
        }
      }
      this.tvis = 1;
    } else if (this.mode === "caret") {
      const c = this.caretPoint();
      if (c) {
        this.tx = c.x;
        this.ty = c.y;
      }
      this.tl = 9 + Math.sin(now / 520) * 2.2;
      this.tvis = 1;
    } else {
      this.tl = 26;
      this.tvis = 0;
    }
    const speed: WriteSpeed = job ? job.speed : "typing";
    const { w, cap } = springParams(speed, touching);
    this.s = stepSpring(this.s, this.tx, this.ty, w, cap, dt);
    const dts = dt / 1000;
    this.lift += (this.tl - this.lift) * (1 - Math.exp(-dts * 12));
    this.vis += (this.tvis - this.vis) * (1 - Math.exp(-dts * 7));
    this.nudge += ((job ? WRITE_NUDGE : 0) - this.nudge) * (1 - Math.exp(-dts * 10));
    this.render(now, dt, touching);
    this.raf = requestAnimationFrame(this.tick);
  };

  private render(now: number, dt: number, touching: boolean) {
    const x = this.s.x + this.nudge;
    const y = this.s.y - this.lift * 1.1;
    this.ff.style.opacity = this.vis.toFixed(3);
    this.ff.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${(1 + Math.sin(now / 180) * 0.12).toFixed(3)})`;
    this.hist.unshift([x, y]);
    if (this.hist.length > 40) this.hist.pop();
    this.trail.forEach((t, i) => {
      const h = this.hist[Math.min(this.hist.length - 1, (i + 1) * 2)];
      t.style.opacity = (this.vis * (1 - i / 10) * 0.55).toFixed(3);
      t.style.transform = `translate3d(${h[0].toFixed(1)}px,${h[1].toFixed(1)}px,0) scale(${(1 - i * 0.07).toFixed(2)})`;
    });
    if (touching && this.lift < 2 && Math.random() < dt / 90) {
      const sp = this.sparks.find((s) => s.life <= 0);
      if (sp) Object.assign(sp, { life: 1, x, y, vx: (Math.random() - 0.5) * 0.04, vy: -0.02 - Math.random() * 0.03 });
    }
    this.sparks.forEach((s) => {
      if (s.life <= 0) {
        s.el.style.opacity = "0";
        return;
      }
      s.life -= dt / 700;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.el.style.opacity = Math.max(0, s.life * 0.9).toFixed(3);
      s.el.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) scale(${(0.5 + s.life * 0.6).toFixed(2)})`;
    });
  }
}
