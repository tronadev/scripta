/**
 * Compact tuple format stored in `/data/emoticons.json`:
 * - [text]
 * - [text, label]
 * - [text, label, tags]
 */
export type CompactEmoticonTuple =
  | [text: string]
  | [text: string, label: string]
  | [text: string, label: string, tags: string[]];

export interface CompactEmoticonGroup {
  name: string;
  items: CompactEmoticonTuple[];
}

export interface EmoticonSourceMeta {
  name: string;
  url: string;
  license: string;
}

export interface EmoticonCatalogFile {
  version: number;
  total: number;
  sources: EmoticonSourceMeta[];
  groups: CompactEmoticonGroup[];
}

export interface EmoticonItem {
  id: string;
  text: string;
  label: string | null;
  tags: readonly string[];
  category: string;
}

export interface EmoticonCategoryGroup {
  name: string;
  items: readonly EmoticonItem[];
}

export interface EmoticonCategorySummary {
  name: string;
  count: number;
}

export interface EmoticonCatalog {
  sources: readonly EmoticonSourceMeta[];
  groups: readonly EmoticonCategoryGroup[];
  items: readonly EmoticonItem[];
  categories: readonly EmoticonCategorySummary[];
}

const DATA_URL = "/data/emoticons.json";

/**
 * Hydrates the compact `/data/emoticons.json` schema into normalized read-only
 * structures while defensively dropping empty, corrupted (`U+FFFD`), or duplicate entries.
 */
export function hydrateEmoticonCatalog(raw: EmoticonCatalogFile): EmoticonCatalog {
  const seen = new Set<string>();
  const groups: EmoticonCategoryGroup[] = [];
  const items: EmoticonItem[] = [];
  const categories: EmoticonCategorySummary[] = [];

  for (const group of raw.groups) {
    const groupItems: EmoticonItem[] = [];

    for (const tuple of group.items) {
      if (!Array.isArray(tuple) || typeof tuple[0] !== "string") continue;
      const text = tuple[0].trim();
      if (!text || text.includes("\uFFFD") || /[\r\n]/.test(text)) continue;
      if (seen.has(text)) continue;
      seen.add(text);

      const rawLabel = tuple.length >= 2 && typeof tuple[1] === "string"
        ? tuple[1].trim()
        : "";
      const rawTags = tuple.length >= 3 && Array.isArray(tuple[2])
        ? tuple[2].filter((t): t is string => typeof t === "string" && t.trim().length > 0)
        : [];

      const item: EmoticonItem = {
        id: text,
        text,
        label: rawLabel.length > 0 ? rawLabel : null,
        tags: rawTags.map((t) => t.trim().toLowerCase()),
        category: group.name,
      };
      groupItems.push(item);
      items.push(item);
    }

    if (groupItems.length > 0) {
      groups.push({ name: group.name, items: groupItems });
      categories.push({ name: group.name, count: groupItems.length });
    }
  }

  return {
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    groups,
    items,
    categories,
  };
}

let cachedCatalogPromise: Promise<EmoticonCatalog> | null = null;

/**
 * Fetches and caches the compact emoticon catalog on demand.
 * Failed requests clear the cache so subsequent opens or retries can recover.
 */
export function loadEmoticons(): Promise<EmoticonCatalog> {
  if (!cachedCatalogPromise) {
    cachedCatalogPromise = (async () => {
      const response = await fetch(DATA_URL);
      if (!response.ok) {
        throw new Error(`Failed to load emoticons (${response.status})`);
      }
      const raw = (await response.json()) as EmoticonCatalogFile;
      if (!raw || !Array.isArray(raw.groups)) {
        throw new Error("Invalid emoticon catalog format.");
      }
      return hydrateEmoticonCatalog(raw);
    })().catch((err: unknown) => {
      cachedCatalogPromise = null;
      throw err;
    });
  }
  return cachedCatalogPromise;
}

/** @internal Test helper to reset module cache between tests. */
export function resetEmoticonsCacheForTests(): void {
  cachedCatalogPromise = null;
}
