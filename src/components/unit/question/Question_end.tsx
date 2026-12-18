import Link from "next/link";
import { useState } from "react";
import { getOrCreateDraftId } from "../../../features/record/draft";
import { collectSubmission } from "../../../features/submit/collectSubmission";

const MIN_SECRET = 4;

export default function QuestionEnd() {
  const [secret, setSecret] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [needPhotos, setNeedPhotos] = useState(false);
  const [publicId, setPublicId] = useState<string | null>(null);

  const secretOk = Array.from(secret.trim()).length >= MIN_SECRET;

  const handleSubmit = async () => {
    setSending(true);
    setError("");
    setNeedPhotos(false);
    try {
      getOrCreateDraftId(localStorage);
      const payload = collectSubmission(localStorage, secret);
      if (!payload.photos) {
        setNeedPhotos(true);
        setError("대표 사진이 아직 없어요.");
        return;
      }
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.publicId) setPublicId(json.publicId);
      else {
        setError(json.message || "저장 중 문제가 생겼어요. 다시 보내 주세요.");
        if (res.status === 400 && /사진/.test(json.message || "")) setNeedPhotos(true);
      }
    } catch {
      setError("네트워크가 불안정해요. 다시 보내 주세요.");
    } finally {
      setSending(false);
    }
  };

  if (publicId) {
    const link = `${window.location.origin}/river/ending_credit/${publicId}`;
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-gray-900 text-white px-6 text-center">
        <h1 className="text-2xl font-bold mb-4">🎉 제출이 완료되었어요!</h1>
        <p className="mb-2">내 결과 링크</p>
        <div className="bg-white text-black px-4 py-2 rounded-lg font-mono text-sm break-all mb-4">{link}</div>
        <p className="mb-2">내 비밀 단어</p>
        <div className="bg-white text-black px-4 py-2 rounded-lg text-xl mb-4">{secret.trim()}</div>
        <p className="text-sm opacity-80 mb-10">
          내년에 작년 기록을 찾을 때 필요해요. 캡처해 두세요!
          <br />
          (둘 중 하나만 있어도 찾을 수 있어요)
        </p>
        <button onClick={() => (window.location.href = `/river/ending_credit/${publicId}`)} className="bg-customGreen py-2 px-6 rounded-lg">
          라디오 들으러 가기
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-gray-900 text-white overflow-hidden relative px-6">
      <div className="absolute top-[30%] animate-credits text-center w-full max-w-sm">
        <p className="text-lg leading-relaxed mb-6">
          올해도 수고하셨습니다! 2026년도 오류를 완벽하게 잡진 못 했어요. <br />
          😞; <br />
          <br /> ↓ 지금까지 쓴 것을 꼭 꼭 제출해주세요~~~ ↓
        </p>
        <p className="text-sm mb-2">내년에 이 기록을 찾을 비밀 단어를 정해 줘 ({MIN_SECRET}자 이상)</p>
        <input
          type="text"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          autoComplete="off"
          className="w-full text-center text-white p-2 border-b-2 border-white bg-transparent focus:outline-none mb-4"
        />
        <button
          onClick={handleSubmit}
          className="bg-customGreen text-white py-2 px-6 rounded-lg hover:bg-customDGreen opacity-0 animate-button disabled:opacity-50"
          disabled={sending || !secretOk}
        >
          {sending ? "보내는 중..." : "보내기"}
        </button>
        {error && (
          <div className="mt-4 text-sm space-y-2">
            <p>{error}</p>
            {needPhotos && (
              <Link href="/river/6">
                <span className="underline">사진 단계로 돌아가기</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
