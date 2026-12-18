export const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;

export type PrepareResult = { ok: true; blob: Blob } | { ok: false; reason: "too-large" };

/** 압축본을 쓰고, 압축이 안 되면 10MB 이하 원본만 허용한다. */
export async function prepareForUpload(file: File, compress: (f: File) => Promise<Blob>): Promise<PrepareResult> {
  try {
    return { ok: true, blob: await compress(file) };
  } catch {
    if (file.size <= MAX_ORIGINAL_BYTES) return { ok: true, blob: file };
    return { ok: false, reason: "too-large" };
  }
}
