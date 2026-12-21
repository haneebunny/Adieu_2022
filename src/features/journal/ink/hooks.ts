import { RefObject, useEffect, useState } from "react";
import { InkWriter } from "./inkWriter";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(m.matches);
    update();
    if (m.addEventListener) m.addEventListener("change", update);
    return () => {
      if (m.removeEventListener) m.removeEventListener("change", update);
    };
  }, []);
  return reduced;
}

export function useInkWriter(rootRef: RefObject<HTMLElement>, reduced: boolean): InkWriter | null {
  const [writer, setWriter] = useState<InkWriter | null>(null);
  useEffect(() => {
    if (!rootRef.current) return;
    const w = new InkWriter(rootRef.current, { reducedMotion: reduced });
    setWriter(w);
    return () => {
      w.destroy();
      setWriter(null);
    };
  }, [rootRef, reduced]);
  return writer;
}
