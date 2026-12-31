import { describe, it, expect } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  buildSearchRegex,
  clearLiveSearchHighlights,
  findAllMatchesInText,
  findInEditor,
  liveSearchHighlightField,
  matchesFileFilters,
  syncLiveSearchHighlights,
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

  describe("liveSearchHighlightField and findInEditor focusEditor", () => {
    it("highlights matches, tracks active index, clears highlights, and respects focusEditor=false", () => {
      const parent = document.createElement("div");
      document.body.appendChild(parent);
      const view = new EditorView({
        state: EditorState.create({
          doc: "alpha beta alpha gamma alpha",
          extensions: [liveSearchHighlightField],
        }),
        parent,
      });

      try {
        const res = syncLiveSearchHighlights(view, "alpha", {
          matchCase: false,
          matchWholeWord: true,
          searchMode: "normal",
        });
        expect(res.index).toBe(1);
        expect(res.total).toBe(3);
        expect(view.state.field(liveSearchHighlightField).size).toBe(3);

        const input = document.createElement("input");
        document.body.appendChild(input);
        input.focus();

        const nav1 = findInEditor(view, "alpha", {
          matchCase: false,
          matchWholeWord: true,
          wrapAround: true,
          searchMode: "normal",
          focusEditor: false,
        });
        expect(nav1).toEqual({ found: true, index: 1, total: 3 });
        expect(document.activeElement).toBe(input);

        const nav2 = findInEditor(view, "alpha", {
          matchCase: false,
          matchWholeWord: true,
          wrapAround: true,
          searchMode: "normal",
          focusEditor: false,
        });
        expect(nav2).toEqual({ found: true, index: 2, total: 3 });
        expect(document.activeElement).toBe(input);

        clearLiveSearchHighlights(view);
        expect(view.state.field(liveSearchHighlightField).size).toBe(0);
        input.remove();
      } finally {
        view.destroy();
        parent.remove();
      }
    });
  });
});
