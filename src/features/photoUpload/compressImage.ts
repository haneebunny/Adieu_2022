/** 긴 변 2000px, 약 1MB JPEG로 줄인다. SSR에서 불러오지 않도록 동적 import한다. */
export async function compressImage(file: File): Promise<Blob> {
  const { default: imageCompression } = await import("browser-image-compression");
  return imageCompression(file, {
    maxWidthOrHeight: 2000,
    maxSizeMB: 1,
    fileType: "image/jpeg",
    initialQuality: 0.85,
    useWebWorker: true,
  });
}
