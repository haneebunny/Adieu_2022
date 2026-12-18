import { DRAFT_KEY, KV } from "./storage";

export const DRAFT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

function defaultMakeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateDraftId(storage: KV, makeId: () => string = defaultMakeId): string {
  const existing = storage.getItem(DRAFT_KEY);
  if (existing && DRAFT_ID_PATTERN.test(existing)) return existing;
  const id = makeId();
  storage.setItem(DRAFT_KEY, id);
  return id;
}
