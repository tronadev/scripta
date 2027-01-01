/**
 * Shared layout and control class tokens for all Find & Replace modal tabs
 * so heights, column proportions, and button densities stay identical across tabs.
 */
export const SEARCH_TAB_GRID_CLASS =
  "grid grid-cols-1 md:grid-cols-[1fr_188px] gap-3 items-start md:min-h-[142px]";

export const SEARCH_LABEL_CLASS =
  "block text-[0.625rem] uppercase font-bold tracking-wide text-[var(--text-muted)] mb-1";

export const SEARCH_INPUT_CLASS =
  "w-full h-8 px-2.5 rounded-sm bg-[var(--bg-app)] border border-[var(--border-color)] text-[var(--text-main)] font-mono text-xs focus:outline-none focus:border-[var(--accent)]";

export const SEARCH_ACTIONS_COL_CLASS = "flex flex-col gap-1.5";

export const SEARCH_ACTION_DIVIDER_CLASS =
  "h-px bg-[var(--border-color)] w-full";

export const SEARCH_BTN_PRIMARY_CLASS =
  "w-full h-7 px-2.5 rounded-sm bg-accent text-accent-contrast font-medium hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap";

export const SEARCH_BTN_SECONDARY_CLASS =
  "w-full h-7 px-2.5 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap";

export const SEARCH_BTN_COMPACT_CLASS =
  "w-full h-7 px-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[0.6875rem] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap";
