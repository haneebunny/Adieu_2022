import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import ChapterCover from "./components/ChapterCover";
import JournalFrame from "./components/JournalFrame";
import QuestionSheet from "./components/QuestionSheet";
import { useInkWriter, useReducedMotion } from "./ink/hooks";
import { afterQuestion, beforeQuestion, resumeIndex } from "./progress";
import { ChapterNo, chapterInfo, chapterLabel, PHOTO_CHAPTER, questionsOf } from "./questions";

export default function ChapterPage({ chapter }: { chapter: ChapterNo }) {
  const router = useRouter();
  const info = chapterInfo(chapter);
  const questions = questionsOf(chapter);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const writer = useInkWriter(rootRef, reduced);
  const [phase, setPhase] = useState<"cover" | "sheet">("cover");
  const [index, setIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!router.isReady) return;
    const q = Number(router.query.q);
    if (router.query.q !== undefined && Number.isInteger(q) && q >= 0 && q < questions.length) {
      setIndex(q);
      setPhase("sheet");
    } else {
      setIndex(resumeIndex(window.localStorage, chapter));
    }
  }, [router.isReady, router.query.q, chapter, questions.length]);

  const endCover = useCallback(() => setPhase("sheet"), []);

  /* 다음 장 배경을 미리 받아 둔다 */
  useEffect(() => {
    const nextImage = chapter < 5 ? chapterInfo(chapter + 1).image : PHOTO_CHAPTER.image;
    const img = new Image();
    img.src = nextImage;
  }, [chapter]);

  const next = useCallback(() => {
    if (index == null) return;
    const href = afterQuestion(chapter, index);
    if (href.startsWith(`/river/${chapter}?q=`)) {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      router.replace({ pathname: router.pathname, query: { q: nextIndex } }, undefined, { shallow: true });
    } else {
      router.push(href);
    }
  }, [chapter, index, router]);

  const prevHref = index == null ? null : beforeQuestion(chapter, index);
  const back = useCallback(() => {
    if (index == null || !prevHref) return;
    if (index > 0) {
      setIndex(index - 1);
      router.replace({ pathname: router.pathname, query: { q: index - 1 } }, undefined, { shallow: true });
    } else {
      router.push(prevHref);
    }
  }, [index, prevHref, router]);

  return (
    <JournalFrame
      image={info.image}
      lit={phase === "cover"}
      rootRef={rootRef}
      topbar={phase === "sheet" && index != null ? { position: `${index + 1} / ${questions.length}` } : null}
    >
      {phase === "cover" && <ChapterCover info={info} onDone={endCover} />}
      {phase === "sheet" && index != null && writer && (
        <QuestionSheet
          key={questions[index].key}
          question={questions[index]}
          label={chapterLabel(info)}
          writer={writer}
          reduced={reduced}
          rootRef={rootRef}
          onDone={next}
          onBack={prevHref ? back : undefined}
        />
      )}
    </JournalFrame>
  );
}
