/** 쓰는 중인 답을 잠깐(기본 300ms) 모았다가 저장한다. 화면을 떠날 때는 flush로 바로 저장한다. */
export type DraftSaver<T> = {
  schedule(value: T): void;
  flush(): void;
  cancel(): void;
};

export const DRAFT_DELAY = 300;

export function createDraftSaver<T>(save: (value: T) => void, delay: number = DRAFT_DELAY): DraftSaver<T> {
  let pending: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stopTimer = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const flush = () => {
    stopTimer();
    if (!pending) return;
    const { value } = pending;
    pending = null;
    save(value);
  };
  return {
    schedule(value: T) {
      pending = { value };
      stopTimer();
      timer = setTimeout(flush, delay);
    },
    flush,
    cancel() {
      stopTimer();
      pending = null;
    },
  };
}
