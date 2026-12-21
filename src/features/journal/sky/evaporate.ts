import type { Rect } from "../ink/motion";

function mote(root: HTMLElement, x: number, y: number) {
  const m = document.createElement("i");
  m.className = "j-dot";
  root.appendChild(m);
  const dx = (Math.random() - 0.5) * 16;
  const dy = -(28 + Math.random() * 34);
  const anim = m.animate(
    [
      { transform: `translate3d(${x}px,${y}px,0) scale(.6)`, opacity: 0 },
      { opacity: 0.75, offset: 0.25 },
      { transform: `translate3d(${x + dx}px,${y + dy}px,0) scale(.3)`, opacity: 0 },
    ],
    { duration: 1400 + Math.random() * 900, easing: "ease-out" }
  );
  anim.onfinish = () => m.remove();
}

/** 남긴 답 글자를 제자리에서 피어오르며 증발시킨다(시안 v8). */
export function evaporate(glyphs: HTMLElement[], rel: (el: Element) => Rect, root: HTMLElement, reduced: boolean): void {
  glyphs.forEach((g) => {
    if (reduced) {
      g.style.transition = "opacity .4s";
      requestAnimationFrame(() => (g.style.opacity = "0"));
      return;
    }
    const r = rel(g);
    const dl = Math.random() * 500;
    const dx = (Math.random() - 0.5) * 8;
    const dy = -(14 + Math.random() * 16);
    g.style.transition = `transform 2s cubic-bezier(.25,.6,.3,1) ${dl}ms, opacity 1.6s ease-in ${dl + 200}ms, filter 1.6s ease-in ${dl}ms, color .9s ${dl}ms, text-shadow .9s ${dl}ms`;
    g.style.color = "#b8862a";
    g.style.textShadow = "0 0 8px rgba(255,205,110,.8)";
    requestAnimationFrame(() => {
      g.style.transform = `translate(${dx}px,${dy}px)`;
      g.style.opacity = "0";
      g.style.filter = "blur(3px)";
    });
    if (Math.random() < 0.45) setTimeout(() => mote(root, r.l + r.w / 2, r.t + r.h * 0.4), dl + 250);
  });
}

/** 반딧불이 서서히 생겨 살랑이며 하늘 자리까지 올라간다(시안 v8). */
export function flyToSky(root: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }, reduced: boolean): Promise<void> {
  if (reduced) return Promise.resolve();
  const orb = document.createElement("i");
  orb.className = "j-orb";
  root.appendChild(orb);
  const ph = Math.random() * 6;
  const t0 = performance.now();
  const D = 2800;
  return new Promise((resolve) => {
    const f = (now: number) => {
      const el = now - t0;
      const fin = Math.min(1, el / 600);
      const t = Math.max(0, Math.min(1, (el - 350) / D));
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = from.x + (to.x - from.x) * e + Math.sin(t * Math.PI * 2.4 + ph) * 16 * (1 - t * 0.6);
      const y = from.y + (to.y - from.y) * e + Math.cos(t * Math.PI * 3.1 + ph) * 5;
      const flicker = 0.85 + 0.15 * Math.sin(now / 140 + ph);
      orb.style.opacity = (fin * flicker).toFixed(3);
      orb.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${((0.35 + 0.65 * fin) * (1 - 0.25 * t)).toFixed(3)})`;
      if (t < 1) requestAnimationFrame(f);
      else {
        orb.animate([{ opacity: orb.style.opacity }, { opacity: 0 }], { duration: 400 }).onfinish = () => orb.remove();
        resolve();
      }
    };
    requestAnimationFrame(f);
  });
}
