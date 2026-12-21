// 사용: yarn dev 실행 중에 `node scripts/measure-firefly.mjs http://localhost:3000/preview/ink`
// 실제 버벅임만 본다: 느린 프레임(>25ms) 2% 이하, 프레임 간 최대 이동 16px 이하, 덜컥임(2차 차분) 상위 5% 8 이하.
// 반딧불이 획을 긋듯 오르내리는 움직임은 의도한 것이라 덜컥임 기준은 확정 시안 v8(약 6)보다 나빠지지 않는지만 본다.
import { chromium } from "playwright-core";
import { chromePath } from "./chrome-path.mjs";

const url = process.argv[2] || "http://localhost:3000/preview/ink";
const browser = await chromium.launch({ executablePath: chromePath() });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(url, { waitUntil: "networkidle" });
const samples = await page.evaluate(
  () =>
    new Promise((res) => {
      const el = document.querySelector(".j-ff");
      const out = [];
      let t0 = 0;
      let last = performance.now();
      const waitStart = performance.now();
      (function f(now) {
        const op = +getComputedStyle(el).opacity;
        if (!t0 && op > 0.05) t0 = now; // 반딧불이 처음 나타난 순간부터 잰다
        if (t0) {
          const m = new DOMMatrix(getComputedStyle(el).transform);
          out.push([now - last, m.m41, m.m42, op]);
        }
        last = now;
        if ((t0 && now - t0 < 4000) || (!t0 && now - waitStart < 8000)) requestAnimationFrame(f);
        else res(out);
      })(last);
    })
);
let slow = 0;
let maxStep = 0;
const jerks = [];
for (let i = 1; i < samples.length; i++) {
  if (samples[i][0] > 25) slow++;
  if (samples[i][3] >= 0.5 && samples[i - 1][3] >= 0.5) maxStep = Math.max(maxStep, Math.hypot(samples[i][1] - samples[i - 1][1], samples[i][2] - samples[i - 1][2]));
  if (i >= 2 && samples[i][3] >= 0.5 && samples[i - 2][3] >= 0.5) {
    const ax = samples[i][1] - 2 * samples[i - 1][1] + samples[i - 2][1];
    const ay = samples[i][2] - 2 * samples[i - 1][2] + samples[i - 2][2];
    jerks.push(Math.hypot(ax, ay));
  }
}
jerks.sort((a, b) => a - b);
const p95 = jerks[Math.floor(jerks.length * 0.95)] || 0;
const slowRatio = samples.length ? slow / samples.length : 1;
console.log(`frames=${samples.length} slow=${(slowRatio * 100).toFixed(1)}% maxStep=${maxStep.toFixed(1)}px jerk_p95=${p95.toFixed(2)} visible=${jerks.length}`);
await browser.close();
const pass = jerks.length > 30 && slowRatio <= 0.02 && maxStep <= 16 && p95 <= 8;
process.exit(pass ? 0 : 1);
