import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { OPERATOR_CONTACT } from "../../../config/site";
import { extractPublicId } from "../../../features/pastLink/extractPublicId";
import { getOrCreateDraftId } from "../../../features/record/draft";
import { NAME_KEY, PREVIOUS_KEY } from "../../../features/record/storage";

type Step = "name" | "ask" | "link";
type LinkStatus = "idle" | "checking" | "found" | "failed";

export default function Question() {
  const [name, setName] = useState("");
  const [step, setStep] = useState<Step>("name");
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<LinkStatus>("idle");
  const [message, setMessage] = useState("");
  const router = useRouter();

  useEffect(() => {
    const saved = localStorage.getItem(NAME_KEY);
    if (saved) setName(saved);
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    localStorage.setItem(NAME_KEY, e.target.value);
  };

  const start = (previousPublicId: string | null) => {
    getOrCreateDraftId(localStorage);
    if (previousPublicId) localStorage.setItem(PREVIOUS_KEY, previousPublicId);
    else localStorage.removeItem(PREVIOUS_KEY);
    router.push("/river/1");
  };

  const connect = async () => {
    const publicId = extractPublicId(link);
    if (!publicId) {
      setStatus("failed");
      setMessage("링크나 아이디를 다시 확인해 주세요.");
      return;
    }
    setStatus("checking");
    try {
      const res = await fetch("/api/past-record/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, publicId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setStatus("found");
        setTimeout(() => start(publicId), 1200);
      } else {
        setStatus("failed");
        setMessage(json.message || "작년 기록을 찾지 못했어요.");
      }
    } catch {
      setStatus("failed");
      setMessage("잠시 후 다시 시도해 주세요.");
    }
  };

  return (
    <div
      className="h-screen flex flex-col justify-center items-center bg-cover bg-center text-white px-6"
      style={{ backgroundImage: 'url("/img/river_0.png")' }}
    >
      {step === "name" && (
        <div className="flex flex-row items-baseline gap-4">
          <p className="font-bold animate-fadeIn">나의 이름은</p>
          <div className="relative w-32">
            <input
              type="text"
              value={name}
              onChange={handleChange}
              className="w-full text-center text-white p-2 bg-transparent focus:outline-none z-10"
            />
            <div className="absolute bottom-0 left-0 w-full h-0.5 opacity-0 bg-white animate-underline delay-1500"></div>
          </div>
          {name.trim() && (
            <button onClick={() => setStep("ask")} className="hover:scale-150 transition-transform duration-300">
              •
            </button>
          )}
        </div>
      )}

      {step === "ask" && (
        <div className="flex flex-col items-center gap-6 animate-fadeIn text-center">
          <p className="font-bold">작년에도 Adieu 했어요?</p>
          <div className="flex gap-4">
            <button onClick={() => setStep("link")} className="bg-white text-black px-4 py-2 rounded-lg">
              했어요
            </button>
            <button onClick={() => start(null)} className="border border-white px-4 py-2 rounded-lg">
              처음이에요
            </button>
          </div>
        </div>
      )}

      {step === "link" && (
        <div className="flex flex-col items-center gap-4 animate-fadeIn text-center w-full max-w-sm">
          <p className="font-bold">작년 결과 링크나 아이디를 붙여 넣어 줘</p>
          <input
            type="text"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="…/river/ending_credit/아이디"
            className="w-full text-center text-white p-2 border-b-2 border-white bg-transparent focus:outline-none placeholder-white placeholder-opacity-50"
          />
          {status === "found" ? (
            <p>작년 기록을 찾았어요! 올해 엔딩에서 같이 들려줄게요.</p>
          ) : (
            <button
              onClick={connect}
              disabled={status === "checking" || !link.trim()}
              className="bg-white text-black px-4 py-2 rounded-lg disabled:opacity-50"
            >
              {status === "checking" ? "찾는 중…" : "연결하기"}
            </button>
          )}
          {status === "failed" && (
            <div className="text-sm space-y-2">
              <p>{message}</p>
              <p className="opacity-80">
                링크도 비밀 단어도 기억나지 않으면 운영자에게 문의해 주세요.
                {OPERATOR_CONTACT && <> ({OPERATOR_CONTACT})</>}
              </p>
            </div>
          )}
          {status !== "found" && (
            <button onClick={() => start(null)} className="text-xs underline opacity-70">
              비교 없이 계속하기
            </button>
          )}
        </div>
      )}
    </div>
  );
}
