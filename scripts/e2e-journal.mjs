// 사용: yarn dev 실행 중에 `node scripts/e2e-journal.mjs http://localhost:3000 [chapter|full]`
import { chromium } from "playwright-core";
import { chromePath } from "./chrome-path.mjs";

const base = process.argv[2] || "http://localhost:3000";
const scope = process.argv[3] || "chapter";
const browser = await chromium.launch({ executablePath: chromePath() });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
// 실제 Firestore에 쓰지 않도록 제출 API는 늘 막아 둔다
await page.route("**/api/submit", (route) => route.abort());
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const ok = (cond, msg) => {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("ok -", msg);
};
const ready = () => page.waitForSelector("[data-question-ready='true']", { timeout: 20000 });

await page.goto(base + "/", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.getByLabel("이름").fill("테스트");
await page.getByRole("button", { name: "처음이에요", exact: true }).click();
await page.getByRole("button", { name: "펜을 들다" }).click();
await page.waitForURL("**/river/1");
ok(true, "첫 화면 → 1장");
ok((await page.evaluate(() => !!localStorage.getItem("draftId"))), "draftId 생성");
await page.getByRole("button", { name: "화면을 눌러 시작하기" }).click();

await ready();
await page.getByLabel("답").fill("버텼다");
await page.waitForTimeout(600); // 저장 대기(300ms)보다 넉넉히
await page.reload({ waitUntil: "networkidle" });
await page.getByRole("button", { name: "화면을 눌러 시작하기" }).click();
await ready();
ok((await page.getByLabel("답").inputValue()) === "버텼다", "남기기 전에 새로고침해도 쓰던 답이 남음");
await page.getByRole("button", { name: "남기기" }).click();
await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "1", null, { timeout: 15000 });
ok(true, "1번 남기기 → 2번 질문");

await ready();
await page.getByRole("button", { name: "← 이전" }).click();
await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "0", null, { timeout: 15000 });
await ready();
ok((await page.getByLabel("답").inputValue()) === "버텼다", "← 이전 → 1번 질문, 남긴 답이 채워져 있음");
ok((await page.getByRole("button", { name: "← 이전" }).count()) === 0, "1장 첫 질문에는 ← 이전 없음");
ok((await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("sky2026") || "{}")).length)) === 1, "← 이전은 빛을 만들지 않음");
await page.getByRole("button", { name: "남기기" }).click();
await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "1", null, { timeout: 15000 });
ok(true, "다시 남기기 → 2번 질문");

await ready();
await page.getByRole("button", { name: "넘어가기" }).click();
await page.waitForFunction(() => new URL(location.href).searchParams.get("q") === "2", null, { timeout: 15000 });
ok(true, "2번 넘어가기 → 3번 질문");

await ready();
await page.getByLabel("1위").fill("제주 여행");
await page.getByRole("button", { name: "남기기" }).click();
await page.waitForURL("**/river/2", { timeout: 20000 });
ok(true, "1장 마지막 → 2장으로 바로 이동");

const stored = await page.evaluate(() => ({
  a1: localStorage.getItem("answer1"),
  a3: localStorage.getItem("answer3"),
  sky: Object.keys(JSON.parse(localStorage.getItem("sky2026") || "{}")).length,
}));
ok(stored.a1 === "버텼다", "answer1 저장 형식 유지");
ok(stored.a3 === '["제주 여행","",""]', "answer3 저장 형식 유지(JSON 배열)");
ok(stored.sky === 2, "빛 2개(넘어간 질문은 빛 없음)");

await page.goto(base + "/river/2?q=0", { waitUntil: "networkidle" });
await ready();
ok((await page.getByLabel("모은 빛 2개").count()) === 1, "새로고침 뒤에도 빛 2개");

if (scope === "full") {
  await page.goto(base + "/river/contents", { waitUntil: "networkidle" });
  ok((await page.getByText("1장 · 올해의 순간").count()) === 1, "목차에 1장");
  ok((await page.getByText("●○●").count()) === 1, "목차 1장 진행 점 ●○●");
  await page.getByText("2장 · 사람").click();
  await page.waitForURL("**/river/2**");
  ok(true, "목차 → 2장");
}

ok(errors.length === 0, "페이지 오류 없음 " + JSON.stringify(errors));
await browser.close();
