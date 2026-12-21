export type KV = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export const NAME_KEY = "name";
export const DRAFT_KEY = "draftId";
export const PREVIOUS_KEY = "previousPublicId";
export const PHOTO_ITEMS_KEY = "photoItems2026";
export const OLDER_KEY = "olderPublicId";
