import { describe, it, expect } from "vitest";
import {
  buildSearchRegex,
  findAllMatchesInText,
  matchesFileFilters,
  unescapeExtended,
} from "../searchService";

describe("searchService", () => {
  describe("matchesFileFilters", () => {
    it("matches everything when include and exclude filters are empty", () => {
      expect(matchesFileFilters("welcome.md", "", "")).toBe(true);
      expect(matchesFileFilters("new 2", undefined, undefined)).toBe(true);
    });

    it("treats * and *.* include filters as match-all including extensionless tabs", () => {
      expect(matchesFileFilters("new 2", "*.*", "")).toBe(true);
      expect(matchesFileFilters("Dockerfile", "*", "")).toBe(true);
    });

    it("filters using comma-separated include globs", () => {
      expect(matchesFileFilters("notes.md", "*.md, *.ts", "")).toBe(true);
      expect(matchesFileFilters("app.TS", "*.md, *.ts", "")).toBe(true);
      expect(matchesFileFilters("styles.css", "*.md, *.ts", "")).toBe(false);
    });

    it("applies exclude globs after include globs", () => {
      expect(
        matchesFileFilters("bundle.min.js", "*.js", "*.min.js, *.log"),
      ).toBe(false);
      expect(matchesFileFilters("main.js", "*.js", "*.min.js, *.log")).toBe(
        true,
      );
      expect(matchesFileFilters("debug.log", "", "*.log")).toBe(false);
    });
  });

  describe("unescapeExtended and findAllMatchesInText", () => {
    it("unescapes extended sequences", () => {
      expect(unescapeExtended("a\\nb\\tc\\\\d")).toBe("a\nb\tc\\d");
    });

    it("respects whole-word and case options", () => {
      const text = "Cat catalog cat";
      expect(
        findAllMatchesInText(text, "cat", {
          matchCase: false,
          matchWholeWord: true,
          searchMode: "normal",
        }).map((m) => m.matchText),
      ).toEqual(["Cat", "cat"]);

      expect(
        findAllMatchesInText(text, "cat", {
          matchCase: true,
          matchWholeWord: true,
          searchMode: "normal",
        }).map((m) => m.matchText),
      ).toEqual(["cat"]);
    });

    it("returns null for invalid regex without throwing", () => {
      expect(
        buildSearchRegex("[unclosed", {
          matchCase: false,
          matchWholeWord: false,
          searchMode: "regex",
        }),
      ).toBeNull();
    });
  });
});
