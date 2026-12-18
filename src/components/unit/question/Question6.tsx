import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import PhotoPicker from "../../../features/photoUpload/PhotoPicker";

export default function Question6() {
  const [userName, setUserName] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUserName(localStorage.getItem("name"));
  }, []);

  const onReadyChange = useCallback((value: boolean) => setReady(value), []);

  return (
    <div
      className="min-h-screen flex flex-col justify-start items-center bg-cover bg-center bg-fixed pt-20 pb-20"
      style={{ backgroundImage: 'url("/img/river_6.png")', backgroundSize: "cover", backgroundRepeat: "no-repeat" }}
    >
      <h1 className="font-bold text-white mb-6">올해의 대표 사진을 정하자면?</h1>
      <PhotoPicker userName={userName} onReadyChange={onReadyChange} />
      {ready ? (
        <Link href="/river/end">
          <span className="bg-customGreen text-white py-2 px-6 rounded-lg">다 골랐어!</span>
        </Link>
      ) : (
        <p className="text-white/70 text-sm">대표 사진 1장과 사진 5장 이상이 올라가면 다음으로 갈 수 있어요.</p>
      )}
    </div>
  );
}
