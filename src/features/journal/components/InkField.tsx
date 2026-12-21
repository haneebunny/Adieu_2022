import { MutableRefObject, useEffect, useRef } from "react";
import type { InkWriter } from "../ink/inkWriter";
import styles from "./journal.module.css";

export type InkFieldHandle = { display: HTMLDivElement | null; input: HTMLTextAreaElement | null };

type Props = {
  writer: InkWriter | null;
  value: string;
  onChange: (v: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
  onEnter?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  fieldRef?: MutableRefObject<InkFieldHandle | null>;
};

export default function InkField({ writer, value, onChange, ariaLabel, placeholder, className, onEnter, onFocus, onBlur, fieldRef }: Props) {
  const displayRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const shown = useRef(false);

  useEffect(() => {
    if (fieldRef) fieldRef.current = { display: displayRef.current, input: inputRef.current };
  });

  /* 처음 열 때 이미 있던 답은 애니메이션 없이 보여 준다 */
  useEffect(() => {
    if (!writer || shown.current || !displayRef.current) return;
    shown.current = true;
    writer.showStatic(displayRef.current, value);
    // value는 처음 한 번만 반영한다(이후는 syncInput)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writer]);

  return (
    <div className={`${styles.answer} ${className || ""}`} onClick={() => inputRef.current && inputRef.current.focus()}>
      <div ref={displayRef} className={`${styles.display} j-ink-a`} aria-hidden />
      {!value && <span className={styles.ph}>{placeholder || "여기를 눌러 적어 주세요"}</span>}
      <textarea
        ref={inputRef}
        className={styles.input}
        aria-label={ariaLabel}
        value={value}
        rows={1}
        {...({ enterKeyHint: "done" } as Record<string, string>)}
        autoComplete="off"
        spellCheck={false}
        onFocus={() => {
          if (writer && displayRef.current) writer.focus(displayRef.current);
          if (onFocus) onFocus();
        }}
        onBlur={() => {
          if (writer) writer.away();
          if (onBlur) onBlur();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (onEnter) onEnter();
          }
        }}
        onChange={(e) => {
          const v = e.target.value.replace(/\n/g, " ");
          onChange(v);
          if (writer && displayRef.current) writer.syncInput(displayRef.current, v);
        }}
      />
    </div>
  );
}
