import { describe, it, expect } from "vitest";
import type { EmoticonItem } from "../../../../core/data/emoticons";
import {
  EMOTICON_VIRTUAL_CATEGORIES,
  filterEmoticons,
  matchesEmoticonQuery,
} from "../emoticonSearch";

const ITEMS: EmoticonItem[] = [
  {
    id: "( ͡° ͜ʖ ͡°)",
    text: "( ͡° ͜ʖ ͡°)",
    label: "Lenny Face",
    tags: ["lenny", "smirk", "meme"],
    category: "Lenny & Memes",
  },
  {
    id: "¯\\_(ツ)_/¯",
    text: "¯\\_(ツ)_/¯",
    label: "Shrug",
    tags: ["shrug", "idk", "meh"],
    category: "Shrug & Confused",
  },
  {
    id: "(╯°□°)╯︵ ┻━┻",
    text: "(╯°□°)╯︵ ┻━┻",
    label: "Table Flip",
    tags: ["flip", "rage", "angry"],
    category: "Table Flip & Action",
  },
  {
    id: "(=^･ω･^=)",
    text: "(=^･ω･^=)",
    label: "Cat",
    tags: ["cat", "neko"],
    category: "Cute Animals",
  },
];

describe("emoticonSearch", () => {
  it("supports multi-token AND search across text, label, tags, and category", () => {
    expect(matchesEmoticonQuery(ITEMS[0], "lenny smirk")).toBe(true);
    expect(matchesEmoticonQuery(ITEMS[0], "lenny cat")).toBe(false);
    expect(matchesEmoticonQuery(ITEMS[1], "idk")).toBe(true);
    expect(matchesEmoticonQuery(ITEMS[2], "flip angry")).toBe(true);
    expect(matchesEmoticonQuery(ITEMS[3], "animals neko")).toBe(true);
  });

  it("preserves most-recent order in Recent category and filters Favorites", () => {
    const recent = filterEmoticons(ITEMS, {
      category: EMOTICON_VIRTUAL_CATEGORIES.RECENT,
      query: "",
      recentTexts: ["(=^･ω･^=)", "( ͡° ͜ʖ ͡°)"],
      favoriteSet: new Set(),
    });
    expect(recent.map((i) => i.id)).toEqual(["(=^･ω･^=)", "( ͡° ͜ʖ ͡°)"]);

    const favs = filterEmoticons(ITEMS, {
      category: EMOTICON_VIRTUAL_CATEGORIES.FAVORITES,
      query: "shrug",
      recentTexts: [],
      favoriteSet: new Set(["¯\\_(ツ)_/¯", "(=^･ω･^=)"]),
    });
    expect(favs.map((i) => i.id)).toEqual(["¯\\_(ツ)_/¯"]);
  });
});
