import type { SpecialCharacterItem } from "../../../core/data/specialCharacters";

/**
 * Widely recognized HTML named entities for common Unicode code points
 * that may be stored as numeric references in the compact catalog.
 */
const COMMON_HTML_NAMED_ENTITIES: Readonly<Record<string, string>> = {
  "U+00A0": "&nbsp;",
  "U+00AD": "&shy;",
  "U+2002": "&ensp;",
  "U+2003": "&emsp;",
  "U+2009": "&thinsp;",
  "U+200C": "&zwnj;",
  "U+200D": "&zwj;",
  "U+200E": "&lrm;",
  "U+200F": "&rlm;",
  "U+2013": "&ndash;",
  "U+2014": "&mdash;",
  "U+2018": "&lsquo;",
  "U+2019": "&rsquo;",
  "U+201A": "&sbquo;",
  "U+201C": "&ldquo;",
  "U+201D": "&rdquo;",
  "U+201E": "&bdquo;",
  "U+2020": "&dagger;",
  "U+2021": "&Dagger;",
  "U+2022": "&bull;",
  "U+2026": "&hellip;",
  "U+2030": "&permil;",
  "U+2032": "&prime;",
  "U+2033": "&Prime;",
  "U+2039": "&lsaquo;",
  "U+203A": "&rsaquo;",
  "U+2044": "&frasl;",
  "U+20AC": "&euro;",
  "U+2122": "&trade;",
};

/**
 * Short contextual hints for frequently confused punctuation and invisible characters.
 */
const CHARACTER_USAGE_HINTS: Readonly<Record<string, string>> = {
  "U+00A0": "Prevents line break between words",
  "U+00AD": "Breaks word only at line end",
  "U+2002": "Width of an N (half em)",
  "U+2003": "Width of an M (full em)",
  "U+2009": "Narrow spacing between symbols",
  "U+200B": "Invisible line-break opportunity",
  "U+200C": "Prevents ligature joining",
  "U+200D": "Joins characters or emoji sequences",
  "U+2010": "Word hyphenation",
  "U+2011": "Hyphen that forbids line break",
  "U+2012": "Matches width of digits",
  "U+2013": "Numeric & date ranges",
  "U+2014": "Sentence breaks & parentheticals",
  "U+2015": "Dialogue / quotation dash",
  "U+2018": "Opening curly single quote",
  "U+2019": "Closing quote / apostrophe",
  "U+201C": "Opening curly double quote",
  "U+201D": "Closing curly double quote",
  "U+2026": "Single-character ellipsis",
};

const PRESERVED_ACRONYMS = new Set([
  "CJK",
  "ASCII",
  "HTML",
  "UTF",
  "CSS",
  "URL",
  "PDF",
  "LTR",
  "RTL",
  "BOM",
  "NBSP",
  "NNBSP",
  "MMSP",
  "ZWSP",
  "ZWNJ",
  "ZWJ",
  "WJ",
  "LRM",
  "RLM",
  "LRE",
  "RLE",
  "LRO",
  "RLO",
  "LRI",
  "RLI",
  "FSI",
  "PDI",
  "ALM",
  "SHY",
  "CGJ",
  "VS",
  "ID",
  "OK",
  "TV",
  "PC",
  "II",
  "III",
  "IV",
  "VI",
  "VII",
  "VIII",
  "IX",
  "XI",
  "XII",
]);

const LOWERCASE_WORDS = new Set(["of", "for", "and", "to", "in", "on", "with", "at", "by", "or"]);

/**
 * Returns a named HTML entity for the item (either stored in the catalog
 * or mapped from common standard entities). Returns null if only numeric exists.
 */
export function getNamedHtmlEntity(item: SpecialCharacterItem): string | null {
  if (item.html.startsWith("&") && !item.html.startsWith("&#")) {
    return item.html;
  }
  return COMMON_HTML_NAMED_ENTITIES[item.unicode.toUpperCase()] ?? null;
}

/**
 * Preferred HTML code shown and copied first (named entity when available,
 * otherwise the catalog's numeric reference).
 */
export function getDisplayHtmlCode(item: SpecialCharacterItem): string {
  return getNamedHtmlEntity(item) ?? item.html;
}

/**
 * Converts ALL-CAPS Unicode names to readable Title Case while leaving
 * already mixed-case descriptions untouched.
 */
export function formatCharacterDescription(description: string): string {
  const hasLowercase = /[a-z]/.test(description);
  const hasUppercase = /[A-Z]/.test(description);
  if (!hasUppercase || hasLowercase) {
    return description;
  }

  let isFirstWord = true;
  return description.replace(/[A-Za-z0-9]+/g, (token) => {
    const upper = token.toUpperCase();
    const isStart = isFirstWord;
    isFirstWord = false;

    if (PRESERVED_ACRONYMS.has(upper)) {
      return upper;
    }

    const lower = token.toLowerCase();
    if (!isStart && LOWERCASE_WORDS.has(lower)) {
      return lower;
    }

    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

/**
 * Returns a concise usage hint for commonly confused characters, if available.
 */
export function getCharacterUsageHint(unicode: string): string | null {
  return CHARACTER_USAGE_HINTS[unicode.toUpperCase()] ?? null;
}

/**
 * Distinguishes default bracketed glyph previews ("[ X ]") from custom
 * textual placeholders ("[NBSP]", "[EnSp]", "[\t]") so glyph previews can
 * render in a larger proportional font while labels stay crisp in monospace.
 */
export function isDefaultCharExample(item: SpecialCharacterItem): boolean {
  return item.example === `[ ${item.char} ]`;
}

/**
 * Matches a character item against a user query across Unicode code point,
 * raw/formatted description, numeric & named HTML entities, hints, and category.
 */
export function matchesCharacterQuery(
  item: SpecialCharacterItem,
  rawQuery: string,
): boolean {
  const q = rawQuery.toLowerCase().trim();
  if (!q) return true;

  const namedHtml = getNamedHtmlEntity(item);
  const usageHint = getCharacterUsageHint(item.unicode);

  return (
    item.unicode.toLowerCase().includes(q) ||
    item.description.toLowerCase().includes(q) ||
    item.html.toLowerCase().includes(q) ||
    (namedHtml !== null && namedHtml.toLowerCase().includes(q)) ||
    (usageHint !== null && usageHint.toLowerCase().includes(q)) ||
    item.category.toLowerCase().includes(q)
  );
}
