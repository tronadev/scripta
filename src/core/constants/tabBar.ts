/**
 * Vertical Tab Bar width configuration (in CSS pixels).
 */
export const TAB_BAR_WIDTH = {
  DEFAULT: 240,
  MIN: 160,
  MAX: 320,
  /** Maximum fraction of viewport width the vertical tab bar may occupy. */
  MAX_VIEWPORT_RATIO: 0.4,
} as const;

/**
 * Multi-row (wrapped) horizontal Tab Bar height configuration (in CSS pixels).
 * Caps vertical growth so dozens of open tabs stay scrollable instead of crushing the editor.
 */
export const TAB_BAR_WRAP = {
  /** Maximum visible rows before vertical scrolling activates (each row 28px + 4px gap + padding). */
  MAX_ROWS: 4,
  /** Concrete CSS max-height matching 4 wrapped rows (4 * 28 + 3 * 4 + 8 = 132px). */
  MAX_HEIGHT_PX: 132,
} as const;

export function getMaxTabBarWidth(viewportWidth?: number): number {
  if (
    typeof viewportWidth === "number" &&
    Number.isFinite(viewportWidth) &&
    viewportWidth > 0
  ) {
    return Math.max(
      TAB_BAR_WIDTH.MIN,
      Math.min(
        TAB_BAR_WIDTH.MAX,
        Math.round(viewportWidth * TAB_BAR_WIDTH.MAX_VIEWPORT_RATIO),
      ),
    );
  }
  return TAB_BAR_WIDTH.MAX;
}

export function clampTabBarWidth(
  width: number,
  viewportWidth?: number,
): number {
  if (!Number.isFinite(width)) return TAB_BAR_WIDTH.DEFAULT;
  const maxWidth = getMaxTabBarWidth(viewportWidth);
  return Math.max(TAB_BAR_WIDTH.MIN, Math.min(maxWidth, Math.round(width)));
}
