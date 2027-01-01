import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  hydrateEmoticonCatalog,
  loadEmoticons,
  resetEmoticonsCacheForTests,
} from "../emoticons";
import type { EmoticonCatalogFile } from "../emoticons";

describe("emoticons catalog", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetEmoticonsCacheForTests();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("hydrates 1/2/3-element tuples and filters empty, U+FFFD, multiline, and duplicate entries", () => {
    const raw: EmoticonCatalogFile = {
      version: 1,
      total: 6,
      sources: [
        {
          name: "kaomoji-collection",
          url: "https://github.com/kaomojiya-collection/kaomoji-collection",
          license: "MIT",
        },
      ],
      groups: [
        {
          name: "Lenny & Memes",
          items: [
            ["( ͡° ͜ʖ ͡°)", "Lenny Face", ["Lenny", "SMIRK"]],
            ["ಠ_ಠ", "Look of Disapproval"],
            ["( ͡° ͜ʖ ͡°)", "Duplicate Lenny"],
            ["✞(◠‿◠)\uFFFD"],
            ["   "],
            ["line1\nline2"],
          ],
        },
        {
          name: "Cute Animals",
          items: [["ʕ•ᴥ•ʔ"]],
        },
      ],
    };

    const catalog = hydrateEmoticonCatalog(raw);

    expect(catalog.categories).toEqual([
      { name: "Lenny & Memes", count: 2 },
      { name: "Cute Animals", count: 1 },
    ]);
    expect(catalog.items).toHaveLength(3);
    expect(catalog.items[0]).toEqual({
      id: "( ͡° ͜ʖ ͡°)",
      text: "( ͡° ͜ʖ ͡°)",
      label: "Lenny Face",
      tags: ["lenny", "smirk"],
      category: "Lenny & Memes",
    });
    expect(catalog.items[1]).toEqual({
      id: "ಠ_ಠ",
      text: "ಠ_ಠ",
      label: "Look of Disapproval",
      tags: [],
      category: "Lenny & Memes",
    });
    expect(catalog.items[2]).toEqual({
      id: "ʕ•ᴥ•ʔ",
      text: "ʕ•ᴥ•ʔ",
      label: null,
      tags: [],
      category: "Cute Animals",
    });
  });

  it("caches fetched catalog across calls and retries after failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({
        ok: true,
        json: async (): Promise<EmoticonCatalogFile> => ({
          version: 1,
          total: 1,
          sources: [],
          groups: [
            {
              name: "Shrug & Confused",
              items: [["¯\\_(ツ)_/¯", "Shrug", ["shrug", "idk"]]],
            },
          ],
        }),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(loadEmoticons()).rejects.toThrow("500");

    const first = await loadEmoticons();
    const second = await loadEmoticons();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first).toBe(second);
    expect(first.items[0].text).toBe("¯\\_(ツ)_/¯");
  });
});
