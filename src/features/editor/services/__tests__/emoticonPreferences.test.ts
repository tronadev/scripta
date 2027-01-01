import { describe, it, expect } from "vitest";
import {
  MAX_RECENT_EMOTICONS,
  loadFavoriteEmoticons,
  loadRecentEmoticons,
  recordRecentEmoticon,
  toggleFavoriteEmoticon,
} from "../emoticonPreferences";
import type { KeyValueStorage } from "../emoticonPreferences";

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe("emoticonPreferences", () => {
  it("dedupes, prepends, and caps recent emoticons", () => {
    const storage = createMemoryStorage();
    let list: string[] = [];

    for (let i = 0; i < MAX_RECENT_EMOTICONS + 5; i++) {
      list = recordRecentEmoticon(`e-${i}`, list, storage);
    }

    expect(list).toHaveLength(MAX_RECENT_EMOTICONS);
    expect(list[0]).toBe(`e-${MAX_RECENT_EMOTICONS + 4}`);

    list = recordRecentEmoticon("e-10", list, storage);
    expect(list[0]).toBe("e-10");
    expect(list.filter((x) => x === "e-10")).toHaveLength(1);
    expect(loadRecentEmoticons(storage)).toEqual(list);
  });

  it("toggles favorites cleanly and persists via injected storage", () => {
    const storage = createMemoryStorage();
    let favs = toggleFavoriteEmoticon("¯\\_(ツ)_/¯", [], storage);
    expect(favs).toEqual(["¯\\_(ツ)_/¯"]);
    expect(loadFavoriteEmoticons(storage)).toEqual(["¯\\_(ツ)_/¯"]);

    favs = toggleFavoriteEmoticon("¯\\_(ツ)_/¯", favs, storage);
    expect(favs).toEqual([]);
    expect(loadFavoriteEmoticons(storage)).toEqual([]);
  });

  it("fails safely when storage throws", () => {
    const throwingStorage: KeyValueStorage = {
      getItem: () => {
        throw new Error("Blocked");
      },
      setItem: () => {
        throw new Error("QuotaExceeded");
      },
    };

    expect(loadRecentEmoticons(throwingStorage)).toEqual([]);
    expect(loadFavoriteEmoticons(throwingStorage)).toEqual([]);
    expect(recordRecentEmoticon(":)", [], throwingStorage)).toEqual([":)"]);
    expect(toggleFavoriteEmoticon(":)", [], throwingStorage)).toEqual([":)"]);
  });
});
