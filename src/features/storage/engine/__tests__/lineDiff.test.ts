import { describe, it, expect } from "vitest";
import { computeLineDiff } from "../lineDiff";

describe("computeLineDiff", () => {
  it("returns empty hunks for identical text and normalizes CRLF vs LF", () => {
    expect(computeLineDiff("a\nb\nc", "a\nb\nc")).toEqual({
      tooLarge: false,
      hunks: [],
      addedCount: 0,
      removedCount: 0,
    });

    expect(computeLineDiff("a\r\nb\r\nc", "a\nb\nc")).toEqual({
      tooLarge: false,
      hunks: [],
      addedCount: 0,
      removedCount: 0,
    });
  });

  it("handles single-line edits and empty-to-non-empty additions", () => {
    const edited = computeLineDiff("line 1\nold\nline 3", "line 1\nnew\nline 3");
    expect(edited.tooLarge).toBe(false);
    expect(edited.addedCount).toBe(1);
    expect(edited.removedCount).toBe(1);
    expect(edited.hunks).toHaveLength(1);
    expect(edited.hunks[0].lines.map((l) => l.kind)).toEqual([
      "context",
      "remove",
      "add",
      "context",
    ]);

    const added = computeLineDiff("", "hello\nworld");
    expect(added.addedCount).toBe(2);
    expect(added.removedCount).toBe(0);

    const removed = computeLineDiff("hello\nworld", "");
    expect(removed.addedCount).toBe(0);
    expect(removed.removedCount).toBe(2);
  });

  it("splits distant changes into multiple hunks with context lines", () => {
    const base = Array.from({ length: 20 }, (_, i) => `row-${i + 1}`);
    const next = [...base];
    next[1] = "row-2-edited";
    next[18] = "row-19-edited";

    const result = computeLineDiff(base.join("\n"), next.join("\n"), 2);
    expect(result.tooLarge).toBe(false);
    expect(result.hunks).toHaveLength(2);
    expect(result.addedCount).toBe(2);
    expect(result.removedCount).toBe(2);
  });

  it("falls back with tooLarge=true when changed core exceeds matrix limit", () => {
    const a = Array.from({ length: 1600 }, (_, i) => `old-${i}`).join("\n");
    const b = Array.from({ length: 1600 }, (_, i) => `new-${i}`).join("\n");
    const result = computeLineDiff(a, b);
    expect(result.tooLarge).toBe(true);
    expect(result.hunks).toEqual([]);
  });
});
