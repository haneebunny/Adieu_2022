import { useEffect, useState } from "react";
import Radio from "./Radio";
import Ending from "../../components/unit/ending/Ending";
import { REFLECTION_YEAR } from "../record/constants";
import { fetchResponseByPublicId } from "../record/fetchResponse";
import { normalizeAnswers, toRecord } from "../record/normalize";
import type { Answers, ReflectionRecord } from "../record/types";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "legacy" }
  | { kind: "radio"; record: ReflectionRecord; past: Answers | null; older: Answers | null };

export default function EndingSwitch({ publicId }: { publicId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    (async () => {
      const raw = await fetchResponseByPublicId(publicId);
      if (!raw) return { kind: "missing" } as State;
      if (raw.reflectionYear !== REFLECTION_YEAR) return { kind: "legacy" } as State;
      const record = toRecord(raw);
      // 2025(previous)와 2024(older) 기록을 함께 불러온다. 하나가 실패해도 방송은 나간다.
      const answersOf = async (id: string | null): Promise<Answers | null> => {
        if (!id) return null;
        const pastRaw = await fetchResponseByPublicId(id).catch((): null => null);
        return pastRaw ? normalizeAnswers(pastRaw) : null;
      };
      const [past, older] = await Promise.all([answersOf(record.previousPublicId), answersOf(record.olderPublicId)]);
      return { kind: "radio", record, past, older } as State;
    })()
      .then((next) => alive && setState(next))
      .catch(() => alive && setState({ kind: "missing" }));
    return () => {
      alive = false;
    };
  }, [publicId]);

  if (state.kind === "legacy") return <Ending publicId={publicId} />;
  if (state.kind === "radio") return <Radio record={state.record} past={state.past} older={state.older} />;
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#14110f] text-amber-50">
      {state.kind === "loading" ? "주파수 맞추는 중…" : "방송을 찾지 못했어요. 링크를 다시 확인해 주세요."}
    </div>
  );
}
