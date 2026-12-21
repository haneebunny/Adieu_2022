import { GetServerSideProps } from "next";
import { useEffect, useRef, useState } from "react";
import { useInkWriter, useReducedMotion } from "../../src/features/journal/ink/hooks";

export const getServerSideProps: GetServerSideProps = async () =>
  process.env.NODE_ENV === "production" ? { notFound: true } : { props: {} };

export default function InkPreview() {
  const rootRef = useRef<HTMLDivElement>(null);
  const qRef = useRef<HTMLDivElement>(null);
  const aRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [value, setValue] = useState("");
  useEffect(() => {
    if (writer && qRef.current) writer.write(qRef.current, "2026년을 한 마디로 말하면?").then(() => writer.away());
  }, [writer]);
  return (
    <div ref={rootRef} style={{ position: "relative", height: "100dvh", background: "#e9d6ae", padding: 40, fontSize: 16, color: "#2b1d0f" }}>
      <div ref={qRef} className="j-ink-q" data-testid="q" style={{ fontFamily: "'Nanum Myeongjo', serif", fontWeight: 700, fontSize: 21, lineHeight: 1.55, wordBreak: "keep-all" }} />
      <div style={{ position: "relative", marginTop: 24, minHeight: 60, borderBottom: "1px solid #6b4a24" }}>
        <div ref={aRef} className="j-ink-a" style={{ lineHeight: 1.75, wordBreak: "keep-all" }} />
        <textarea
          aria-label="답"
          spellCheck={false}
          value={value}
          onFocus={() => aRef.current && writer && writer.focus(aRef.current)}
          onBlur={() => writer && writer.away()}
          onChange={(e) => {
            setValue(e.target.value);
            if (writer && aRef.current) writer.syncInput(aRef.current, e.target.value);
          }}
          style={{ position: "absolute", inset: 0, width: "100%", background: "transparent", color: "transparent", WebkitTextFillColor: "transparent", caretColor: "#2b1d0f", border: 0, outline: 0, resize: "none", font: "inherit", lineHeight: 1.75 }}
        />
      </div>
    </div>
  );
}
