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
});
