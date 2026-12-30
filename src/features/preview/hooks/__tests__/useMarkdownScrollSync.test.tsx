import { describe, it, expect } from "vitest";
import {
  interpolateLineForScrollTop,
  interpolateScrollTopForLine,
} from "../useMarkdownScrollSync";

describe("useMarkdownScrollSync interpolation", () => {
  const anchors = [
    { line: 1, top: 0 },
    { line: 5, top: 100 },
    { line: 10, top: 600 },
  ];

  it("interpolates scrollTop linearly between source-line anchors", () => {
    expect(interpolateScrollTopForLine(anchors, 1, 800)).toBe(0);
    expect(interpolateScrollTopForLine(anchors, 3, 800)).toBe(50);
    expect(interpolateScrollTopForLine(anchors, 7.5, 800)).toBe(350);
    expect(interpolateScrollTopForLine(anchors, 12, 800)).toBe(800);
    expect(interpolateScrollTopForLine([], 5, 800)).toBe(0);
  });

  it("interpolates source line linearly from preview scrollTop", () => {
    expect(interpolateLineForScrollTop(anchors, 0)).toBe(1);
    expect(interpolateLineForScrollTop(anchors, 50)).toBe(3);
    expect(interpolateLineForScrollTop(anchors, 350)).toBe(7.5);
    expect(interpolateLineForScrollTop(anchors, 999)).toBe(10);
    expect(interpolateLineForScrollTop([], 50)).toBe(1);
  });

  it("interpolates smoothly before first anchor and blends bottom tail to maxScrollTop", () => {
    const offsetAnchors = [
      { line: 14, top: 260 },
      { line: 40, top: 900 },
      { line: 120, top: 2400 },
    ];
    // Top region before first body anchor (e.g. LaTeX title header)
    expect(interpolateLineForScrollTop(offsetAnchors, 0, 1800)).toBe(1);
    expect(interpolateLineForScrollTop(offsetAnchors, 130, 1800)).toBeCloseTo(7.5, 5);
    expect(interpolateScrollTopForLine(offsetAnchors, 1, 1800)).toBe(0);
    expect(interpolateScrollTopForLine(offsetAnchors, 7.5, 1800)).toBeCloseTo(130, 5);

    // Bottom tail smoothly reaches last line at maxScrollTop
    const beforeBottom = interpolateLineForScrollTop(offsetAnchors, 1700, 1800);
    const atBottom = interpolateLineForScrollTop(offsetAnchors, 1800, 1800);
    expect(beforeBottom).toBeGreaterThan(80);
    expect(beforeBottom).toBeLessThan(120);
    expect(atBottom).toBe(120);
  });
});
