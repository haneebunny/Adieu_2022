import { useEffect, useRef, useState } from "react";
import { getOrCreateDraftId } from "../record/draft";
import { uploadToCloudinary } from "./cloudinary";
import { compressImage } from "./compressImage";
import { loadStoredPhotos, saveStoredPhotos } from "./photoStorage";
import { prepareForUpload } from "./prepareForUpload";
import { createUploadQueue, MAX_MORE, MIN_MORE, PhotoItem, PhotoSlot, summarize } from "./uploadQueue";

const STATUS_LABEL: Record<PhotoItem["status"], string> = {
  waiting: "대기 중",
  preparing: "줄이는 중",
  uploading: "올리는 중",
  done: "완료",
  failed: "실패",
};

const newId = (slot: PhotoSlot) => `${slot}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type Props = { userName: string | null; onReadyChange(ready: boolean): void; onBusyChange?(busy: boolean): void };

export default function PhotoPicker({ userName, onReadyChange, onBusyChange }: Props) {
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [notice, setNotice] = useState("");
  const queueRef = useRef<ReturnType<typeof createUploadQueue> | null>(null);

  useEffect(() => {
    const draftId = getOrCreateDraftId(window.localStorage);
    const queue = createUploadQueue({
      prepare: (file) => prepareForUpload(file, compressImage),
      upload: (blob, publicId) => uploadToCloudinary(blob, publicId),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      // 누적 시도 횟수를 붙여, 직접 다시 올릴 때도 이전 시도와 이름이 겹치지 않게 한다
      makePublicId: (item) => `adieu/2026/${draftId}/${item.id}-${item.attempts}`,
      onChange: (next) => {
        setItems(next);
        saveStoredPhotos(window.localStorage, next);
      },
    });
    queue.restore(loadStoredPhotos(window.localStorage));
    queueRef.current = queue;
  }, []);

  const summary = summarize(items);
  useEffect(() => {
    onReadyChange(summary.canProceed);
  }, [summary.canProceed, onReadyChange]);
  useEffect(() => {
    if (onBusyChange) onBusyChange(summary.busy);
  }, [summary.busy, onBusyChange]);

  const main = items.find((i) => i.slot === "main");
  const more = items.filter((i) => i.slot === "more");

  const pickMain = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    const queue = queueRef.current;
    if (!file || !queue) return;
    if (main) queue.remove(main.id);
    queue.add([{ id: newId("main"), slot: "main", file, previewUrl: URL.createObjectURL(file) }]);
  };

  const pickMore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    const queue = queueRef.current;
    if (!queue) return;
    const room = Math.max(MAX_MORE - more.length, 0);
    setNotice(files.length > room ? `사진은 최대 ${MAX_MORE}장까지만! 앞의 ${room}장만 담았어요.` : "");
    queue.add(
      files.slice(0, room).map((file) => ({ id: newId("more"), slot: "more" as PhotoSlot, file, previewUrl: URL.createObjectURL(file) }))
    );
  };

  const card = (item: PhotoItem, size: string) => (
    <div key={item.id} className="relative bg-white p-1.5 pb-5 shadow-[0_6px_14px_rgba(0,0,0,.35)]" style={{ transform: `rotate(${item.id.charCodeAt(item.id.length - 1) % 2 ? 2 : -2}deg)` }}>
      <img src={item.previewUrl} alt="" className={`${size} object-cover rounded-lg ${item.status === "done" ? "" : "opacity-60"}`} />
      <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-xs text-white">{STATUS_LABEL[item.status]}</span>
      {/* 보이는 ✕는 작게 두고, 누르는 곳은 44px로 넓힌다 */}
      <button
        type="button"
        aria-label="사진 빼기"
        onClick={() => queueRef.current && queueRef.current.remove(item.id)}
        className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1"
      >
        <span aria-hidden className="rounded bg-black/60 px-1 text-xs text-white">
          ✕
        </span>
      </button>
      {item.status === "failed" && (
        <div className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/70 p-1 text-center text-xs text-white">
          {item.error === "too-large" ? (
            "이 사진은 열 수 없어요. 다른 사진을 골라 주세요"
          ) : (
            <button
              type="button"
              className="-my-[14px] inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 underline"
              onClick={() => queueRef.current && queueRef.current.retry(item.id)}
            >
              다시 올리기
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col items-center text-center text-[#2a1c0e]">
      <label className="inline-block border border-[#2a1c0e] rounded-full px-5 py-2 cursor-pointer mb-4 min-h-[44px]">
        대표 사진 선택
        <input type="file" accept="image/*" onChange={pickMain} className="hidden" />
      </label>

      {main && (
        <div className="mb-6 flex flex-col items-center">
          <p>✨{userName}의 2026년✨</p>
          {card(main, "w-56 h-56")}
          <p>↑당신 멋져↑</p>
        </div>
      )}

      {main && (
        <>
          <h2 className="font-bold">올해의 사진 {MIN_MORE}~{MAX_MORE}장 뽑아줘!</h2>
          <p className="mb-6">앨범에서 즐겨찾기한 사진을 참고해주세요... ❤︎</p>
          <p className="mb-2">
            {summary.moreDone} / 최소 {MIN_MORE}장 · 최대 {MAX_MORE}장
          </p>
          <label className="inline-block border border-[#2a1c0e] rounded-full px-5 py-2 cursor-pointer mb-2 min-h-[44px]">
            파일 선택
            <input type="file" accept="image/*" multiple onChange={pickMore} className="hidden" />
          </label>
          {notice && <p className="text-sm mb-2">{notice}</p>}
          {more.length > 0 && <div className="w-full grid grid-cols-3 gap-3 mb-6">{more.map((i) => card(i, "w-24 h-24"))}</div>}
        </>
      )}
    </div>
  );
}
