import { describe, expect, it } from "vitest";
import { buildResponseDoc, idInput, songKeyword, validateSubmission } from "../../src/server/submission";

const url = (n: string) => `https://res.cloudinary.com/dhui5qhc7/image/upload/v1/adieu/2026/d/${n}.jpg`;
const valid = () => ({
  name: " 지우 ",
  draftId: "draft-1234-abcd",
  answers: { answer1: "버텼다", answer3: '["제주",""]', answer10: "", answer11: ["윤슬밴드 - 여름 끝"], answer19: "떡볶이" },
  photos: { main: url("m"), more: ["1", "2", "3", "4", "5"].map(url) },
  previousPublicId: "old1234",
  olderPublicId: "older24a",
  secret: " 고등어구이 ",
});

describe("validateSubmission", () => {
  it("정상 입력을 정리한다", () => {
    const r = validateSubmission(valid());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.name).toBe("지우");
    expect(r.value.answers.answer3).toEqual(["제주"]);
    expect(r.value.answers.answer23).toBe("");
    expect(r.value.secret).toBe("고등어구이");
  });
  it("이름, draftId, 사진, 비밀 단어를 검사한다", () => {
    expect(validateSubmission({ ...valid(), name: " " }).ok).toBe(false);
    expect(validateSubmission({ ...valid(), draftId: "../x" }).ok).toBe(false);
    expect(validateSubmission({ ...valid(), photos: null }).ok).toBe(false);
    expect(validateSubmission({ ...valid(), photos: { main: url("m"), more: ["1", "2", "3", "4"].map(url) } }).ok).toBe(false);
    expect(validateSubmission({ ...valid(), photos: { main: "https://evil.example/a.jpg", more: ["1", "2", "3", "4", "5"].map(url) } }).ok).toBe(false);
    expect(validateSubmission({ ...valid(), secret: "abc" }).ok).toBe(false);
    expect(validateSubmission({ ...valid(), secret: "가".repeat(65) }).ok).toBe(false);
  });
  it("previousPublicId는 형식이 아니면 null", () => {
    const r = validateSubmission({ ...valid(), previousPublicId: "../../x" });
    expect(r.ok && r.value.previousPublicId).toBeNull();
  });
  it("olderPublicId는 형식이 맞으면 받고, 아니면 null", () => {
    const ok = validateSubmission(valid());
    expect(ok.ok && ok.value.olderPublicId).toBe("older24a");
    const bad = validateSubmission({ ...valid(), olderPublicId: "../../x" });
    expect(bad.ok && bad.value.olderPublicId).toBeNull();
    const hangul = validateSubmission({ ...valid(), olderPublicId: "하니1234" });
    expect(hangul.ok && hangul.value.olderPublicId).toBe("하니1234");
    const missing = validateSubmission({ ...valid(), olderPublicId: undefined });
    expect(missing.ok && missing.value.olderPublicId).toBeNull();
  });
});

describe("submission helpers", () => {
  it("songKeyword는 answer10, 없으면 answer11 첫 곡", () => {
    const r = validateSubmission(valid());
    if (!r.ok) throw new Error("invalid");
    expect(songKeyword(r.value.answers)).toBe("윤슬밴드 - 여름 끝");
  });
  it("idInput은 소울푸드로 answer19를 쓴다", () => {
    const r = validateSubmission(valid());
    if (!r.ok) throw new Error("invalid");
    expect(idInput(r.value).soulFood).toBe("떡볶이");
  });
  it("buildResponseDoc은 2026 필드를 채운다", () => {
    const r = validateSubmission(valid());
    if (!r.ok) throw new Error("invalid");
    const doc = buildResponseDoc(r.value, {
      publicId: "pid12345",
      songVideoId: null,
      previousPublicId: null,
      olderPublicId: "older24a",
      radioAi: null,
      createdAt: "TS",
    });
    expect(doc).toMatchObject({
      publicId: "pid12345",
      name: "지우",
      reflectionYear: 2026,
      questionSetVersion: "adieu-2025-v1",
      songVideoId: null,
      previousPublicId: null,
      olderPublicId: "older24a",
      draftId: "draft-1234-abcd",
      createdAt: "TS",
      answer1: "버텼다",
    });
    expect(doc).not.toHaveProperty("secret");
    expect(doc.radioAi).toBeNull();
    expect(doc.videos).toBeNull();
  });
  it("buildResponseDoc은 영상 정보를 videos에 담고, 비었으면 null", () => {
    const r = validateSubmission(valid());
    if (!r.ok) throw new Error("invalid");
    const base = { publicId: "pid12345", songVideoId: null, previousPublicId: null, olderPublicId: null, radioAi: null, createdAt: "TS" };
    const videos = { answer12: { id: "W6KtUOmPfN8", title: "제목", channel: "채널" } };
    expect(buildResponseDoc(r.value, { ...base, videos }).videos).toEqual(videos);
    expect(buildResponseDoc(r.value, { ...base, videos: {} }).videos).toBeNull();
  });
  it("buildResponseDoc은 AI 문장을 radioAi에 담는다", () => {
    const r = validateSubmission(valid());
    if (!r.ok) throw new Error("invalid");
    const radioAi = { corners: { "1": ["한마디"] }, notes: { answer2: "끼어드는 말" }, letter: ["편지"], flow: [] as string[] };
    const doc = buildResponseDoc(r.value, {
      publicId: "pid12345",
      songVideoId: null,
      previousPublicId: null,
      olderPublicId: null,
      radioAi,
      createdAt: "TS",
    });
    expect(doc.radioAi).toEqual(radioAi);
  });
});
