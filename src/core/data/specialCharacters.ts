export interface CharacterEntry {
  unicode: string;
  char: string;
  description: string;
  html: string;
  example: string;
}

export interface CharacterCategoryGroup {
  name: string;
  items: CharacterEntry[];
}

export interface SpecialCharacterItem extends CharacterEntry {
  category: string;
}

export interface CategorySummary {
  name: string;
  count: number;
}

export interface SpecialCharacterCatalog {
  groups: CharacterCategoryGroup[];
  items: SpecialCharacterItem[];
  categories: CategorySummary[];
}

/**
 * Compact tuple format stored in `/data/special-characters.json`:
 * - [hex, description]
 * - [hex, description, html]
 * - [hex, description, html, example]
 */
export type CompactCharacterTuple =
  | [hex: string, description: string]
  | [hex: string, description: string, html: string]
  | [hex: string, description: string, html: string, example: string];

export interface CompactCharacterGroup {
  name: string;
  items: CompactCharacterTuple[];
}

const DATA_URL = "/data/special-characters.json";

function codePointHexToInfo(hexRaw: string): { code: number | null; char: string } {
  try {
    const hex = hexRaw.replace(/^U\+/i, "").trim();
    const code = parseInt(hex, 16);
    if (Number.isNaN(code)) return { code: null, char: "" };
    return { code, char: String.fromCodePoint(code) };
  } catch {
    return { code: null, char: "" };
  }
}

export function hydrateCharacterCatalog(
  rawGroups: CompactCharacterGroup[],
): SpecialCharacterCatalog {
  const groups: CharacterCategoryGroup[] = rawGroups.map((group) => ({
    name: group.name,
    items: group.items.map((tuple) => {
      const [hex, description, customHtml, customExample] = tuple;
      const normalizedHex = hex.replace(/^U\+/i, "").trim().toUpperCase();
      const { code, char } = codePointHexToInfo(normalizedHex);
      return {
        unicode: `U+${normalizedHex}`,
        char,
        description,
        html: customHtml ?? (code !== null ? `&#${code};` : ""),
        example: customExample ?? `[ ${char} ]`,
      };
    }),
  }));

  const items: SpecialCharacterItem[] = groups.flatMap((group) =>
    group.items.map((item) => ({ ...item, category: group.name })),
  );

  const categories: CategorySummary[] = groups.map((group) => ({
    name: group.name,
    count: group.items.length,
  }));

  return { groups, items, categories };
}

let cachedCatalogPromise: Promise<SpecialCharacterCatalog> | null = null;

/**
 * Fetches and caches the compact Unicode character catalog on demand.
 * Failed requests clear the cache so subsequent opens can retry.
 */
export function loadSpecialCharacters(): Promise<SpecialCharacterCatalog> {
  if (!cachedCatalogPromise) {
    cachedCatalogPromise = (async () => {
      const response = await fetch(DATA_URL);
      if (!response.ok) {
        throw new Error(
          `Failed to load special characters (${response.status})`,
        );
      }
      const rawGroups = (await response.json()) as CompactCharacterGroup[];
      return hydrateCharacterCatalog(rawGroups);
    })().catch((err: unknown) => {
      cachedCatalogPromise = null;
      throw err;
    });
  }
  return cachedCatalogPromise;
}

/** @internal Test helper to reset module cache between tests. */
export function resetSpecialCharactersCacheForTests(): void {
  cachedCatalogPromise = null;
}
