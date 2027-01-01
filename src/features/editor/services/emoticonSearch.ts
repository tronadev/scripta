import type { EmoticonItem } from "../../../core/data/emoticons";

export const EMOTICON_VIRTUAL_CATEGORIES = {
  ALL: "All",
  RECENT: "__recent__",
  FAVORITES: "__favorites__",
} as const;

/**
 * Highlighted categories exposed in the horizontal quick-filter chip strip.
 * Remaining categories remain accessible via SearchableFilterDropdown.
 */
export const QUICK_EMOTICON_CATEGORIES: readonly string[] = [
  "Lenny & Memes",
  "Cute Animals",
  "Table Flip & Action",
  "Happy & Smile",
  "Love & Blush",
  "Shrug & Confused",
  "Sad & Cry",
  "Angry & Annoyed",
  "Classic ASCII",
];

export interface FilterEmoticonsOptions {
  category: string;
  query: string;
  recentTexts: readonly string[];
  favoriteSet: ReadonlySet<string>;
}

/**
 * Multi-token AND search across emoticon text, label, tags, and category.
 */
export function matchesEmoticonQuery(
  item: EmoticonItem,
  rawQuery: string,
): boolean {
  const normalized = rawQuery.toLowerCase().trim();
  if (!normalized) return true;

  const tokens = normalized.split(/\s+/);
  const textLower = item.text.toLowerCase();
  const labelLower = item.label ? item.label.toLowerCase() : "";
  const categoryLower = item.category.toLowerCase();

  return tokens.every(
    (token) =>
      textLower.includes(token) ||
      labelLower.includes(token) ||
      categoryLower.includes(token) ||
      item.tags.some((tag) => tag.includes(token)),
  );
}

/**
 * Filters emoticons by virtual/domain category and optional search query.
 * Preserves most-recently-used ordering when viewing the Recent virtual category.
 */
export function filterEmoticons(
  items: readonly EmoticonItem[],
  options: FilterEmoticonsOptions,
): EmoticonItem[] {
  const { category, query, recentTexts, favoriteSet } = options;

  let base: readonly EmoticonItem[];

  if (category === EMOTICON_VIRTUAL_CATEGORIES.RECENT) {
    const byText = new Map<string, EmoticonItem>();
    for (const item of items) {
      byText.set(item.text, item);
    }
    const ordered: EmoticonItem[] = [];
    for (const text of recentTexts) {
      const found = byText.get(text);
      if (found) ordered.push(found);
    }
    base = ordered;
  } else if (category === EMOTICON_VIRTUAL_CATEGORIES.FAVORITES) {
    base = items.filter((item) => favoriteSet.has(item.text));
  } else if (category === EMOTICON_VIRTUAL_CATEGORIES.ALL) {
    base = items;
  } else {
    base = items.filter((item) => item.category === category);
  }

  if (!query.trim()) {
    return base === items ? [...items] : [...base];
  }

  return base.filter((item) => matchesEmoticonQuery(item, query));
}
