import { RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { InkWriter } from "../ink/inkWriter";
import { createDraftSaver, DraftSaver } from "../draftSaver";
import { markPassed, readAnswer, saveAnswer } from "../progress";
import type { Question } from "../questions";
import { evaporate, flyToSky } from "../sky/evaporate";
import { addLight, notifySky } from "../sky/skyStore";
import InkField, { InkFieldHandle } from "./InkField";
import styles from "./journal.module.css";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/* 저장이 막혀도(용량 초과·사생활 보호 모드) 다음 장으로는 넘어가게 한다 */
function attempt<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

type Props = {
  question: Question;
  label: string;
  writer: InkWriter;
  reduced: boolean;
  rootRef: RefObject<HTMLDivElement>;
  onDone: () => void;
  /* 있으면 "← 이전" 버튼을 보인다 */
  onBack?: () => void;
};

export default function QuestionSheet({ question, label, writer, reduced, rootRef, onDone, onBack }: Props) {
  const initial = typeof window === "undefined" ? "" : readAnswer(window.localStorage, question);
  const [values, setValues] = useState<string[]>(Array.isArray(initial) ? initial : [initial]);
  const [state, setState] = useState<"enter" | "in" | "out">("enter");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shift, setShift] = useState(0);
  const qRef = useRef<HTMLDivElement>(null);
  const reactRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const fields = useRef<Array<{ current: InkFieldHandle | null }>>(values.map(() => ({ current: null })));
  const isList = question.kind.type === "list";
  const hasValue = values.some((v) => v.trim() !== "");
  /* 쓰는 중인 답도 바로 저장한다(예전처럼). 남기기를 누르지 않고 넘어가거나 새로고침해도 답이 남는다 */
  const draft = useRef<DraftSaver<string[]> | null>(null);
  if (!draft.current) {
    draft.current = createDraftSaver<string[]>((v) =>
      attempt(() => saveAnswer(window.localStorage, question, question.kind.type === "list" ? v : v[0]), undefined)
    );
  }
  const touched = useRef(false);
  useEffect(() => {
    if (touched.current) draft.current.schedule(values);
  }, [values]);
  useEffect(() => {
    const d = draft.current;
    const onHide = () => d.flush();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") d.flush();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      d.flush();
    };
  }, []);
  /* 넘기는 중에 화면을 떠나면 다음 질문으로 끌고 가지 않는다 */
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /* 등장 → 반딧불이 질문을 쓴다 */
  useEffect(() => {
    let alive = true;
    (async () => {
      await wait(30);
      if (!alive) return;
      setState("in");
      await wait(reduced ? 200 : 650);
      if (!alive || !qRef.current) return;
      await writer.write(qRef.current, question.prompt);
      if (!alive) return;
      writer.away();
      setReady(true);
    })();
    return () => {
      alive = false;
      writer.clear();
    };
  }, [writer, question, reduced]);

  /* 키보드가 올라오면 답 칸이 보이도록 양피지를 올린다 */
  const fitKeyboard = useCallback(() => {
    const vv = window.visualViewport;
    if (!vv || !areaRef.current) return;
    const bottom = areaRef.current.getBoundingClientRect().bottom + shift;
    setShift(Math.max(0, bottom + 16 - (vv.offsetTop + vv.height)));
  }, [shift]);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    vv.addEventListener("resize", fitKeyboard);
    return () => vv.removeEventListener("resize", fitKeyboard);
  }, [fitKeyboard]);

  const turnPage = async (after: () => void = onDone) => {
    setShift(0);
    setState("out");
    await wait(reduced ? 300 : 750);
    if (mounted.current) after();
  };

  /* 앞 질문으로. 답은 저장하되 넘김 표시(markPassed)나 빛은 만들지 않는다 */
  const back = async () => {
    if (busy || !onBack) return;
    setBusy(true);
    fields.current.forEach((f) => f.current && f.current.input && f.current.input.blur());
    writer.clear();
    writer.away();
    draft.current.flush();
    await turnPage(onBack);
  };

  const skip = async () => {
    if (busy) return;
    setBusy(true);
    writer.clear();
    writer.away();
    draft.current.flush();
    attempt(() => markPassed(window.localStorage, question.key), undefined);
    await turnPage();
  };

  const leave = async () => {
    if (busy || !hasValue || !rootRef.current || !areaRef.current) return;
    setBusy(true);
    fields.current.forEach((f) => f.current && f.current.input && f.current.input.blur());
    writer.clear();
    writer.away();
    const store = window.localStorage;
    draft.current.cancel();
    attempt(() => saveAnswer(store, question, isList ? values : values[0]), undefined);
    attempt(() => markPassed(store, question.key), undefined);
    const root = rootRef.current;
    const area = writer.rel(areaRef.current);
    const glyphs = Array.from(areaRef.current.querySelectorAll<HTMLElement>(".j-g"));
    evaporate(glyphs, (el) => writer.rel(el), root, reduced);
    const { point, isNew } = attempt(() => addLight(store, question.key), { point: { x: 0.5, y: 0.12 }, isNew: false });
    const rootRect = root.getBoundingClientRect();
    const flight = (async () => {
      if (!isNew) return;
      await wait(reduced ? 0 : 900);
      await flyToSky(root, { x: area.l + area.w / 2, y: area.t - 8 }, { x: point.x * rootRect.width, y: point.y * rootRect.height }, reduced);
      notifySky(question.key);
    })();
    await wait(reduced ? 200 : 1100);
    if (!mounted.current) return;
    if (reactRef.current) await writer.write(reactRef.current, question.reaction);
    if (!mounted.current) return;
    writer.away();
    await flight;
    await wait(350);
    if (!mounted.current) return;
    await turnPage();
  };

  const setAt = (i: number, v: string) => {
    touched.current = true;
    setValues((prev) => prev.map((x, j) => (j === i ? v : x)));
  };

  return (
    <div
      className={`${styles.sheet} ${state === "in" ? styles.sheetIn : ""} ${state === "out" ? styles.sheetOut : ""}`}
      style={shift ? { transform: `translateY(${-shift}px)` } : undefined}
      data-question-ready={ready ? "true" : "false"}
    >
      <div className={styles.label}>{label}</div>
      <div ref={qRef} className={`${styles.question} j-ink-q`} />
      <div ref={areaRef}>
        {isList ? (
          values.map((v, i) => (
            <div key={i} className={styles.listRow}>
              <span className={styles.rank}>{i + 1}위</span>
              <InkField
                writer={writer}
                value={v}
                onChange={(nv) => setAt(i, nv)}
                ariaLabel={`${i + 1}위`}
                placeholder={i === 0 ? "여기를 눌러 적어 주세요" : " "}
                onFocus={fitKeyboard}
                fieldRef={fields.current[i]}
              />
            </div>
          ))
        ) : (
          <InkField
            writer={writer}
            value={values[0]}
            onChange={(nv) => setAt(0, nv)}
            ariaLabel="답"
            placeholder={question.placeholder}
            onFocus={fitKeyboard}
            onEnter={leave}
            fieldRef={fields.current[0]}
          />
        )}
      </div>
      <div className={styles.actions}>
        {/* 이전·넘어가기는 왼쪽에 함께, 남기기는 오른쪽 */}
        <div style={{ display: "flex", gap: 4 }}>
          {onBack && (
            <button type="button" className={styles.skip} onClick={back} disabled={busy}>
              ← 이전
            </button>
          )}
          <button type="button" className={styles.skip} onClick={skip} disabled={busy}>
            넘어가기
          </button>
        </div>
        <button type="button" className={styles.leave} onClick={leave} disabled={busy || !hasValue}>
          남기기
        </button>
      </div>
      <div ref={reactRef} className={`${styles.reaction} j-ink-r`} />
    </div>
  );
}
