import { describe, expect, it } from "vitest";
import {
  TAB_BAR_WIDTH,
  clampTabBarWidth,
  getMaxTabBarWidth,
} from "../tabBar";

describe("TAB_BAR_WIDTH config helpers", () => {
  it("clamps width within configured MIN and MAX bounds", () => {
    expect(clampTabBarWidth(100)).toBe(TAB_BAR_WIDTH.MIN);
    expect(clampTabBarWidth(260)).toBe(260);
    expect(clampTabBarWidth(900)).toBe(TAB_BAR_WIDTH.MAX);
  });

  it("caps width at viewport ratio on narrower screens without going below MIN", () => {
    expect(getMaxTabBarWidth(800)).toBe(320);
    expect(clampTabBarWidth(380, 800)).toBe(320);
    expect(getMaxTabBarWidth(300)).toBe(TAB_BAR_WIDTH.MIN);
  });

  it("falls back to DEFAULT for non-finite values and rounds decimals", () => {
    expect(clampTabBarWidth(Number.NaN)).toBe(TAB_BAR_WIDTH.DEFAULT);
    expect(clampTabBarWidth(Number.POSITIVE_INFINITY)).toBe(
      TAB_BAR_WIDTH.DEFAULT,
    );
    expect(clampTabBarWidth(245.6)).toBe(246);
  });
});
