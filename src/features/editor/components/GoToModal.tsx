import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { CornerDownRight, Bookmark, Hash, Navigation } from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { keybindingToString } from "../../../core/commands/registry";
import { useKeybindingStore } from "../../../core/commands/keybindingStore";
import {
  parseLineTarget,
  parseOffsetTarget,
  stepLineTarget,
  type GoToNavigator,
} from "../services/goToTarget";
import { GoToNumericPane } from "./GoToNumericPane";

export type GoToTab = "line" | "offset" | "bookmark";

interface GoToTabMeta {
  id: GoToTab;
  label: string;
  shortcut: string;
  tooltip: string;
  icon: React.ReactNode;
}

const GO_TO_TABS: readonly GoToTabMeta[] = [
  {
    id: "line",
    label: "Line",
    shortcut: "1",
    tooltip: "Jump to a line number or line:col (Alt+1)",
    icon: <Hash className="w-3.5 h-3.5 text-[var(--accent)]" />,
  },
  {
    id: "offset",
    label: "Offset",
    shortcut: "2",
    tooltip: "Jump to a 0-indexed character offset (Alt+2)",
    icon: <Navigation className="w-3.5 h-3.5 text-[var(--accent-blue)]" />,
  },
  {
    id: "bookmark",
    label: "Bookmark",
    shortcut: "3",
    tooltip: "Jump to a saved bookmark in this file (Alt+3)",
    icon: <Bookmark className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />,
  },
];

interface GoToModalProps {
  isOpen: boolean;
  onClose: () => void;
  navigator: GoToNavigator;
}

export const GoToModal: React.FC<GoToModalProps> = ({
  isOpen,
  onClose,
  navigator,
}) => {
  const [activeTab, setActiveTab] = useState<GoToTab>("line");
  const [lineInput, setLineInput] = useState("");
  const [offsetInput, setOffsetInput] = useState("");
  const [selectedBookmarkIndex, setSelectedBookmarkIndex] = useState(0);
  const toggleBookmarkShortcut = useKeybindingStore((s) => {
    const kb = s.getKeybinding("file.toggleBookmark");
    return kb ? keybindingToString(kb) : null;
  });

  const lineInputRef = useRef<HTMLInputElement>(null);
  const offsetInputRef = useRef<HTMLInputElement>(null);
  const bookmarkListRef = useRef<HTMLDivElement>(null);
  const bookmarkOptionRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Position snapshot when modal opens
  const [positionInfo, setPositionInfo] = useState({
    line: 1,
    col: 1,
    maxLines: 1,
    offset: 0,
    maxOffset: 0,
  });

  const bookmarks = useMemo(() => {
    if (!isOpen) return [];
    return navigator.getBookmarks();
  }, [isOpen, navigator]);

  const [prevIsOpen, setPrevIsOpen] = useState(false);
  if (isOpen && !prevIsOpen) {
    setPrevIsOpen(true);
    const pos = navigator.getCurrentPosition();
    setPositionInfo(pos);
    setLineInput(String(pos.line));
    setOffsetInput(String(pos.offset));
    setSelectedBookmarkIndex(0);
    setActiveTab("line");
  } else if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
  }

  // Focus active control when tab changes or modal opens
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      if (activeTab === "line") {
        lineInputRef.current?.focus();
        lineInputRef.current?.select();
      } else if (activeTab === "offset") {
        offsetInputRef.current?.focus();
        offsetInputRef.current?.select();
      } else {
        bookmarkListRef.current?.focus();
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [isOpen, activeTab]);

  // Keep active bookmark item scrolled into view during arrow navigation
  useEffect(() => {
    if (!isOpen || activeTab !== "bookmark") return;
    bookmarkOptionRefs.current[selectedBookmarkIndex]?.scrollIntoView?.({
      block: "nearest",
    });
  }, [isOpen, activeTab, selectedBookmarkIndex]);

  const parsedLine = useMemo(
    () => parseLineTarget(lineInput, positionInfo.maxLines),
    [lineInput, positionInfo.maxLines],
  );
  const parsedOffset = useMemo(
    () => parseOffsetTarget(offsetInput, positionInfo.maxOffset),
    [offsetInput, positionInfo.maxOffset],
  );

  const hasLineError = lineInput.trim().length > 0 && parsedLine === null;
  const hasOffsetError = offsetInput.trim().length > 0 && parsedOffset === null;

  const handleStepLine = useCallback(
    (delta: number) => {
      setLineInput((prev) =>
        stepLineTarget(prev, delta, positionInfo.maxLines),
      );
    },
    [positionInfo.maxLines],
  );

  const canJump =
    activeTab === "line"
      ? parsedLine !== null
      : activeTab === "offset"
        ? parsedOffset !== null
        : bookmarks.length > 0;

  const handleGoBookmark = useCallback(
    (line: number) => {
      navigator.jumpToBookmark(line);
      onClose();
    },
    [navigator, onClose],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (activeTab === "line") {
        if (!parsedLine) return;
        navigator.goToLine(parsedLine.line, parsedLine.col);
        onClose();
      } else if (activeTab === "offset") {
        if (parsedOffset === null) return;
        navigator.goToOffset(parsedOffset);
        onClose();
      } else {
        const bm = bookmarks[selectedBookmarkIndex];
        if (bm) handleGoBookmark(bm.line);
      }
    },
    [
      activeTab,
      parsedLine,
      parsedOffset,
      bookmarks,
      selectedBookmarkIndex,
      navigator,
      onClose,
      handleGoBookmark,
    ],
  );

  // Alt+1 / Alt+2 / Alt+3 tab switching derived from GO_TO_TABS
  const handleModalKeyDown = (e: React.KeyboardEvent) => {
    if (!e.altKey) return;
    const matched = GO_TO_TABS.find((t) => t.shortcut === e.key);
    if (matched) {
      e.preventDefault();
      setActiveTab(matched.id);
    }
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title="Go To"
      icon={<CornerDownRight className="w-4 h-4 text-[var(--accent)]" />}
      maxWidthClass="max-w-md"
      containerHeightClass="h-auto max-h-[85vh]"
    >
      <form
        onSubmit={handleSubmit}
        className="flex flex-col p-4 gap-4 text-xs select-none"
        onKeyDown={handleModalKeyDown}
      >
        {/* Navigation Tabs (Line, Offset, Bookmark) */}
        <div
          role="tablist"
          aria-label="Go To modes"
          className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--bg-toolbar)] border border-[var(--border-color)]"
        >
          {GO_TO_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`goto-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`goto-panel-${tab.id}`}
                title={tab.tooltip}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[var(--bg-surface)] text-[var(--text-highlight)] shadow-xs"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.id === "bookmark" && bookmarks.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[0.625rem] bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] text-[var(--accent-yellow)] font-semibold">
                    {bookmarks.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Consistent tab body height prevents modal jumping across tabs */}
        <div
          id={`goto-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`goto-tab-${activeTab}`}
          className="min-h-[156px] sm:h-[156px] flex flex-col justify-center"
        >
          {activeTab === "line" && (
            <GoToNumericPane
              inputId="goto-line-input"
              inputRef={lineInputRef}
              currentDisplay={`${positionInfo.line}${positionInfo.col > 1 ? ` : ${positionInfo.col}` : ""}`}
              minValue={1}
              maxValue={positionInfo.maxLines}
              value={lineInput}
              onChange={setLineInput}
              placeholder={`1 - ${positionInfo.maxLines} (or line:col)`}
              hasError={hasLineError}
              errorMessage={`Enter a line between 1 and ${positionInfo.maxLines} (or line:col).`}
              onStep={handleStepLine}
              canIncrement={
                parsedLine === null || parsedLine.line < positionInfo.maxLines
              }
              canDecrement={parsedLine === null || parsedLine.line > 1}
            />
          )}

          {activeTab === "offset" && (
            <GoToNumericPane
              inputId="goto-offset-input"
              inputRef={offsetInputRef}
              currentDisplay={String(positionInfo.offset)}
              minValue={0}
              maxValue={positionInfo.maxOffset}
              value={offsetInput}
              onChange={setOffsetInput}
              placeholder={`0 - ${positionInfo.maxOffset}`}
              hasError={hasOffsetError}
              errorMessage={`Enter an offset between 0 and ${positionInfo.maxOffset}.`}
            />
          )}

          {activeTab === "bookmark" &&
            (bookmarks.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-[var(--text-muted)] gap-2">
                <Bookmark className="w-8 h-8 text-[var(--text-subtle)] stroke-[1.5]" />
                <span className="font-medium text-[var(--text-main)]">
                  No Bookmarks Found
                </span>
                <span className="text-[0.6875rem] max-w-xs text-[var(--text-muted)]">
                  {toggleBookmarkShortcut ? (
                    <>
                      Use <b>{toggleBookmarkShortcut}</b> in the editor to
                      toggle bookmarks on any line.
                    </>
                  ) : (
                    "Click the editor gutter or use Line Bookmarks menu to toggle bookmarks on any line."
                  )}
                </span>
              </div>
            ) : (
              <div
                ref={bookmarkListRef}
                role="listbox"
                aria-label="Saved bookmarks"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSelectedBookmarkIndex((prev) =>
                      Math.min(bookmarks.length - 1, prev + 1),
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSelectedBookmarkIndex((prev) => Math.max(0, prev - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    const bm = bookmarks[selectedBookmarkIndex];
                    if (bm) handleGoBookmark(bm.line);
                  }
                }}
                className="flex flex-col gap-1 max-h-[156px] overflow-y-auto p-1 rounded-md bg-[var(--bg-app)] border border-[var(--border-color)] outline-none focus:border-[var(--accent)]"
              >
                {bookmarks.map((bm, index) => {
                  const isSelected = index === selectedBookmarkIndex;
                  return (
                    <div
                      key={`${bm.line}-${bm.pos}`}
                      ref={(el) => {
                        bookmarkOptionRefs.current[index] = el;
                      }}
                      role="option"
                      aria-selected={isSelected}
                      title={`Line ${bm.line}: ${bm.text}`}
                      onClick={() => {
                        setSelectedBookmarkIndex(index);
                        handleGoBookmark(bm.line);
                      }}
                      className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[var(--accent)] text-[var(--text-on-accent)]"
                          : "hover:bg-[var(--bg-surface)] text-[var(--text-main)]"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Bookmark
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected
                              ? "text-[var(--text-on-accent)] fill-[var(--text-on-accent)]"
                              : "text-[var(--accent-yellow)]"
                          }`}
                        />
                        <span className="font-mono font-semibold shrink-0 tabular-nums">
                          Line {bm.line}:
                        </span>
                        <span className="truncate text-[0.6875rem] opacity-90">
                          {bm.text}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
        </div>

        {/* Unified Footer across all 3 tabs */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-color)]">
          <span className="text-[0.6875rem] text-[var(--text-subtle)] min-h-[1rem]">
            {canJump ? (
              <>
                Press <b>Enter</b> to jump
              </>
            ) : null}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canJump}
              className="px-4 py-1.5 rounded bg-[var(--accent)] hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed text-[var(--text-on-accent)] font-medium shadow-xs transition-opacity cursor-pointer"
            >
              Go
            </button>
          </div>
        </div>
      </form>
    </ModalWrapper>
  );
};
