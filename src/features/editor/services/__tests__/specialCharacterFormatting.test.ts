import { describe, it, expect } from "vitest";
import type { SpecialCharacterItem } from "../../../../core/data/specialCharacters";
import {
  formatCharacterDescription,
  getCharacterUsageHint,
  getDisplayHtmlCode,
  getNamedHtmlEntity,
  isDefaultCharExample,
  matchesCharacterQuery,
} from "../specialCharacterFormatting";

function makeItem(overrides: Partial<SpecialCharacterItem>): SpecialCharacterItem {
  return {
    unicode: "U+2013",
    char: "\u2013",
    description: "EN DASH",
    html: "&#8211;",
    example: "[ \u2013 ]",
    category: "Punctuation",
    ...overrides,
  };
}

describe("specialCharacterFormatting", () => {
  it("converts ALL-CAPS descriptions to Title Case while preserving acronyms and mixed case", () => {
    expect(formatCharacterDescription("SINGLE HIGH-REVERSED-9 QUOTATION MARK")).toBe(
      "Single High-Reversed-9 Quotation Mark",
    );
    expect(formatCharacterDescription("CJK COMPATIBILITY IDEOGRAPH")).toBe(
      "CJK Compatibility Ideograph",
    );
    expect(formatCharacterDescription("No-Break Space")).toBe("No-Break Space");
    expect(formatCharacterDescription("SIGN FOR START OF HEADING")).toBe(
      "Sign for Start of Heading",
    );
  });

  it("maps standard named HTML entities without overriding catalog named entities", () => {
    const enDash = makeItem({ unicode: "U+2013", html: "&#8211;" });
    expect(getNamedHtmlEntity(enDash)).toBe("&ndash;");
    expect(getDisplayHtmlCode(enDash)).toBe("&ndash;");

    const bullet = makeItem({
      unicode: "U+2022",
      char: "\u2022",
      description: "BULLET",
      html: "&bull;",
    });
    expect(getNamedHtmlEntity(bullet)).toBe("&bull;");
    expect(getDisplayHtmlCode(bullet)).toBe("&bull;");

    const hyphen = makeItem({
      unicode: "U+2010",
      char: "\u2010",
      description: "HYPHEN",
      html: "&#8208;",
    });
    expect(getNamedHtmlEntity(hyphen)).toBeNull();
    expect(getDisplayHtmlCode(hyphen)).toBe("&#8208;");
  });

  it("returns concise usage hints for commonly confused characters", () => {
    expect(getCharacterUsageHint("U+2013")).toMatch(/ranges/i);
    expect(getCharacterUsageHint("U+2014")).toMatch(/sentence/i);
    expect(getCharacterUsageHint("U+9999")).toBeNull();
  });

  it("distinguishes default bracketed glyph previews from custom placeholders", () => {
    expect(isDefaultCharExample(makeItem({}))).toBe(true);
    expect(
      isDefaultCharExample(
        makeItem({ unicode: "U+00A0", char: "\u00A0", example: "[NBSP]" }),
      ),
    ).toBe(false);
  });

  it("matches queries across Unicode, description, numeric HTML, named HTML, and hints", () => {
    const emDash = makeItem({
      unicode: "U+2014",
      char: "\u2014",
      description: "EM DASH",
      html: "&#8212;",
      example: "[ \u2014 ]",
    });

    expect(matchesCharacterQuery(emDash, "u+2014")).toBe(true);
    expect(matchesCharacterQuery(emDash, "em dash")).toBe(true);
    expect(matchesCharacterQuery(emDash, "&#8212;")).toBe(true);
    expect(matchesCharacterQuery(emDash, "&mdash;")).toBe(true);
    expect(matchesCharacterQuery(emDash, "parentheticals")).toBe(true);
    expect(matchesCharacterQuery(emDash, "nonexistent")).toBe(false);
  });
});
