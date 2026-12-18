import { describe, expect, it } from "vitest";
import { uploadToCloudinary } from "../../src/features/photoUpload/cloudinary";

describe("uploadToCloudinary", () => {
  it("성공하면 secure_url, 요청에 preset과 public_id를 담는다", async () => {
    const captured: { url: string; body: FormData | null } = { url: "", body: null };
    const fakeFetch = (async (input: string, init: { body: FormData }) => {
      captured.url = input;
      captured.body = init.body;
      return new Response(JSON.stringify({ secure_url: "https://res.cloudinary.com/dhui5qhc7/image/upload/a.jpg" }), {
        status: 200,
      });
    }) as unknown as typeof fetch;
    const result = await uploadToCloudinary(new Blob(["x"]), "adieu/2026/d1/main-x-0", fakeFetch);
    expect(result).toBe("https://res.cloudinary.com/dhui5qhc7/image/upload/a.jpg");
    expect(captured.url).toBe("https://api.cloudinary.com/v1_1/dhui5qhc7/image/upload");
    expect(captured.body!.get("upload_preset")).toBe("adieu2024");
    expect(captured.body!.get("public_id")).toBe("adieu/2026/d1/main-x-0");
  });
  it("실패 응답이면 예외", async () => {
    const fakeFetch = (async () =>
      new Response(JSON.stringify({ error: { message: "File size too large" } }), { status: 400 })) as unknown as typeof fetch;
    await expect(uploadToCloudinary(new Blob(["x"]), "id", fakeFetch)).rejects.toThrow("File size too large");
  });
});
