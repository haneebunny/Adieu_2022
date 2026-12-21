export type SpringState = { x: number; y: number; vx: number; vy: number };

/** 임계 감쇠 스프링 한 단계(반암시적 오일러). dt는 50ms로 자른다. */
export function stepSpring(s: SpringState, tx: number, ty: number, w: number, cap: number, dtMs: number): SpringState {
  const dt = Math.min(50, dtMs) / 1000;
  let vx = s.vx + (w * w * (tx - s.x) - 2 * w * s.vx) * dt;
  let vy = s.vy + (w * w * (ty - s.y) - 2 * w * s.vy) * dt;
  const sp = Math.hypot(vx, vy);
  if (sp > cap) {
    vx *= cap / sp;
    vy *= cap / sp;
  }
  return { x: s.x + vx * dt, y: s.y + vy * dt, vx, vy };
}
