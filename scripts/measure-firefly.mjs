// 사용: yarn dev 실행 중에 `node scripts/measure-firefly.mjs http://localhost:3000/preview/ink`
// 반딧불(.j-ff)의 프레임 간 2차 차분(덜컥임) 상위 5%가 3 이하인지 본다.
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
      const t0 = performance.now();
      (function f(now) {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        out.push([m.m41, m.m42, +getComputedStyle(el).opacity]);
        if (now - t0 < 4000) requestAnimationFrame(f);
        else res(out);
      })(t0);
    })
);
const jerks = [];
for (let i = 2; i < samples.length; i++) {
  if (samples[i][2] < 0.5 || samples[i - 2][2] < 0.5) continue;
  const ax = samples[i][0] - 2 * samples[i - 1][0] + samples[i - 2][0];
  const ay = samples[i][1] - 2 * samples[i - 1][1] + samples[i - 2][1];
  jerks.push(Math.hypot(ax, ay));
}
jerks.sort((a, b) => a - b);
const p95 = jerks[Math.floor(jerks.length * 0.95)] || 0;
console.log(`frames=${samples.length} visible=${jerks.length} jerk_p95=${p95.toFixed(2)} max=${(jerks[jerks.length - 1] || 0).toFixed(2)}`);
await browser.close();
process.exit(p95 <= 3 && jerks.length > 30 ? 0 : 1);
