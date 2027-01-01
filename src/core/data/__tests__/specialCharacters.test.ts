import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  hydrateCharacterCatalog,
  loadSpecialCharacters,
  resetSpecialCharactersCacheForTests,
} from "../specialCharacters";

describe("specialCharacters", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetSpecialCharactersCacheForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("hydrates default, named HTML, and custom example tuples accurately", () => {
    const catalog = hydrateCharacterCatalog([
      {
        name: "Punctuation",
        items: [
          ["2010", "HYPHEN"],
          ["2022", "BULLET", "&bull;"],
          ["200B", "ZERO WIDTH SPACE", "&#8203;", "[ ZWSP ]"],
        ],
      },
    ]);

    expect(catalog.categories).toEqual([{ name: "Punctuation", count: 3 }]);
    expect(catalog.items[0]).toEqual({
      unicode: "U+2010",
      char: "\u2010",
      description: "HYPHEN",
      html: "&#8208;",
      example: "[ \u2010 ]",
      category: "Punctuation",
    });
    expect(catalog.items[1].html).toBe("&bull;");
    expect(catalog.items[2].example).toBe("[ ZWSP ]");
  });

  it("caches fetched catalog across calls and retries after failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ name: "Arrows", items: [["2190", "LEFTWARDS ARROW"]] }],
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(loadSpecialCharacters()).rejects.toThrow("503");

    const first = await loadSpecialCharacters();
    const second = await loadSpecialCharacters();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first).toBe(second);
    expect(first.items[0].unicode).toBe("U+2190");
    expect(first.items[0].char).toBe("←");
  });
});
