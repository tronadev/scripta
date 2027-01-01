export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const RECENT_EMOTICONS_STORAGE_KEY = "scripta-emoticon-recent";
export const FAVORITE_EMOTICONS_STORAGE_KEY = "scripta-emoticon-favorites";
export const MAX_RECENT_EMOTICONS = 24;
export const MAX_FAVORITE_EMOTICONS = 100;

function getDefaultStorage(): KeyValueStorage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readStringList(
  key: string,
  maxItems: number,
  storage: KeyValueStorage | null,
): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const entry of parsed) {
      if (typeof entry !== "string") continue;
      const trimmed = entry.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
      if (result.length >= maxItems) break;
    }
    return result;
  } catch {
    return [];
  }
}

function writeStringList(
  key: string,
  values: readonly string[],
  storage: KeyValueStorage | null,
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(values));
  } catch {
    // Ignore quota or private-browsing storage errors.
  }
}

export function loadRecentEmoticons(
  storage: KeyValueStorage | null = getDefaultStorage(),
): string[] {
  return readStringList(
    RECENT_EMOTICONS_STORAGE_KEY,
    MAX_RECENT_EMOTICONS,
    storage,
  );
}

export function recordRecentEmoticon(
  text: string,
  current: readonly string[],
  storage: KeyValueStorage | null = getDefaultStorage(),
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [...current];
  const next = [trimmed, ...current.filter((item) => item !== trimmed)].slice(
    0,
    MAX_RECENT_EMOTICONS,
  );
  writeStringList(RECENT_EMOTICONS_STORAGE_KEY, next, storage);
  return next;
}

export function loadFavoriteEmoticons(
  storage: KeyValueStorage | null = getDefaultStorage(),
): string[] {
  return readStringList(
    FAVORITE_EMOTICONS_STORAGE_KEY,
    MAX_FAVORITE_EMOTICONS,
    storage,
  );
}

export function toggleFavoriteEmoticon(
  text: string,
  current: readonly string[],
  storage: KeyValueStorage | null = getDefaultStorage(),
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [...current];
  const exists = current.includes(trimmed);
  const next = exists
    ? current.filter((item) => item !== trimmed)
    : [trimmed, ...current].slice(0, MAX_FAVORITE_EMOTICONS);
  writeStringList(FAVORITE_EMOTICONS_STORAGE_KEY, next, storage);
  return next;
}
