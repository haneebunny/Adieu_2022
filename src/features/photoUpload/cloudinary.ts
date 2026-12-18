export const CLOUDINARY_CLOUD = "dhui5qhc7";
export const UPLOAD_PRESET = "adieu2024";
export const CLOUDINARY_URL_PREFIX = `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/`;

const defaultFetch: typeof fetch = (input, init) => fetch(input, init);

export async function uploadToCloudinary(blob: Blob, publicId: string, fetchImpl: typeof fetch = defaultFetch): Promise<string> {
  const form = new FormData();
  form.append("file", blob);
  form.append("upload_preset", UPLOAD_PRESET);
  form.append("public_id", publicId);
  const res = await fetchImpl(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, {
    method: "POST",
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || typeof json.secure_url !== "string") {
    throw new Error((json && json.error && json.error.message) || `upload failed (${res.status})`);
  }
  return json.secure_url;
}
