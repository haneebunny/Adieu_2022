import { describe, expect, it } from "vitest";
import { hashSecret, normalizeSecret, secretLength, verifySecret } from "../../src/server/secret";

describe("secret", () => {
  it("해시 후 같은 단어는 통과, 다른 단어는 실패", async () => {
    const stored = await hashSecret("고등어구이");
    expect(stored.algo).toBe("scrypt");
    expect(stored.hash).not.toContain("고등어");
    expect(await verifySecret("고등어구이", stored)).toBe(true);
    expect(await verifySecret("고등어조림", stored)).toBe(false);
  });
  it("앞뒤 공백과 NFC 정규화를 같게 본다", async () => {
    const stored = await hashSecret("  바다  ");
    expect(await verifySecret("바다", stored)).toBe(true);
    expect(await verifySecret("바다".normalize("NFD"), stored)).toBe(true);
  });
  it("같은 단어라도 해시는 매번 다르다(솔트)", async () => {
    const a = await hashSecret("바다");
    const b = await hashSecret("바다");
    expect(a.hash).not.toBe(b.hash);
  });
  it("길이는 글자 수로 센다", () => {
    expect(secretLength("가나다라")).toBe(4);
    expect(normalizeSecret(" ab ")).toBe("ab");
  });
});
