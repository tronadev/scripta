import React from "react";

const EMOTICON_SKELETON_WIDTHS = [
  "w-20",
  "w-14",
  "w-24",
  "w-16",
  "w-28",
  "w-12",
  "w-22",
  "w-18",
  "w-26",
  "w-16",
  "w-20",
  "w-14",
  "w-24",
  "w-18",
  "w-16",
  "w-28",
  "w-14",
  "w-20",
  "w-12",
  "w-24",
  "w-18",
  "w-22",
  "w-16",
  "w-20",
] as const;

/**
 * Skeleton placeholder matching the SpecialCharactersTab table geometry
 * to avoid layout shift while loading `/data/special-characters.json`.
 */
export const SpecialCharactersTableSkeleton: React.FC = () => (
  <div
    aria-label="Loading Unicode character catalog"
    className="w-full animate-pulse"
  >
    <div className="bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] px-3 py-2.5 flex items-center gap-3">
      <div className="h-3 w-16 rounded-xs bg-[var(--bg-control)]" />
      <div className="h-3 flex-1 max-w-44 rounded-xs bg-[var(--bg-control)]" />
      <div className="hidden sm:block h-3 w-20 rounded-xs bg-[var(--bg-control)]" />
      <div className="h-3 w-16 rounded-xs bg-[var(--bg-control)]" />
      <div className="h-3 w-20 rounded-xs bg-[var(--bg-control)]" />
    </div>
    <div className="divide-y divide-[var(--border-subtle)]">
      {Array.from({ length: 10 }).map((_, idx) => (
        <div
          key={`char-skel-${idx}`}
          className="px-3 py-2.5 flex items-center gap-3"
        >
          <div className="h-3.5 w-16 rounded-xs bg-[var(--bg-control)]/80 shrink-0" />
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="h-3.5 w-44 max-w-full rounded-xs bg-[var(--bg-control)]" />
            {idx % 3 === 0 && (
              <div className="h-2.5 w-28 max-w-full rounded-xs bg-[var(--bg-control)]/60" />
            )}
          </div>
          <div className="hidden sm:block h-3.5 w-20 rounded-xs bg-[var(--bg-control)]/70 shrink-0" />
          <div className="h-6 w-14 rounded-sm bg-[var(--bg-app)] border border-[var(--border-subtle)] shrink-0" />
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="h-6 w-12 rounded-sm bg-[var(--bg-control)]/80" />
            <div className="h-6 w-6 rounded-sm bg-[var(--bg-control)]/60" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

/**
 * Shared skeleton placeholder for both EmoticonsTab chunk Suspense fallback
 * and `/data/emoticons.json` fetch state so transitions stay flicker-free.
 */
export const EmoticonGridSkeleton: React.FC = () => (
  <div
    aria-label="Loading emoticon catalog"
    className="p-4 flex flex-wrap gap-1.5 content-start animate-pulse"
  >
    {EMOTICON_SKELETON_WIDTHS.map((widthClass, idx) => (
      <div
        key={`emo-skel-${idx}`}
        className={`h-[2.125rem] ${widthClass} rounded-sm bg-[var(--bg-app)] border border-[var(--border-subtle)]`}
      />
    ))}
  </div>
);
