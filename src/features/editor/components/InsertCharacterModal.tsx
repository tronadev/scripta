import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  Search,
  Omega,
  Copy,
  Check,
  CornerDownLeft,
  Loader2,
  AlertCircle,
  X,
} from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { SearchableFilterDropdown } from "../../../shared/components/SearchableFilterDropdown";
import type { SearchableFilterItem } from "../../../shared/components/SearchableFilterDropdown";
import { TextInput } from "../../../shared/components/TextInput";
import { loadSpecialCharacters } from "../../../core/data/specialCharacters";
import type {
  SpecialCharacterCatalog,
  SpecialCharacterItem,
} from "../../../core/data/specialCharacters";
import {
  formatCharacterDescription,
  getCharacterUsageHint,
  getDisplayHtmlCode,
  getNamedHtmlEntity,
  isDefaultCharExample,
  matchesCharacterQuery,
} from "../services/specialCharacterFormatting";

interface InsertCharacterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (char: string) => void;
}

const PAGE_SIZE = 60;

export const InsertCharacterModal: React.FC<InsertCharacterModalProps> = ({
  isOpen,
  onClose,
  onInsert,
}) => {
  const [catalog, setCatalog] = useState<SpecialCharacterCatalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const categories = useMemo(() => catalog?.categories ?? [], [catalog]);
  const allCharacters = useMemo(() => catalog?.items ?? [], [catalog]);
  const firstCategoryName = categories[0]?.name ?? "All";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedChar, setSelectedChar] = useState<SpecialCharacterItem | null>(
    null,
  );
  const [displayLimit, setDisplayLimit] = useState<number>(PAGE_SIZE);
  const [keepOpen, setKeepOpen] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const isLoading = isOpen && !catalog && !loadError;
  const showCategoryColumn = selectedCategory === "All";

  const selectedRowRef = useRef<HTMLTableRowElement | null>(null);
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const shouldScrollSelectedIntoViewRef = useRef(false);

  useEffect(() => {
    if (!isOpen || catalog || loadError) return;
    let active = true;

    loadSpecialCharacters()
      .then((loaded) => {
        if (!active) return;
        setCatalog(loaded);
        setSelectedCategory(loaded.categories[0]?.name ?? "All");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Failed to load character catalog.",
        );
      });

    return () => {
      active = false;
    };
  }, [isOpen, catalog, loadError, retryToken]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const updateScrollIndicator = useCallback(() => {
    const el = tableContainerRef.current;
    if (!el) {
      setCanScrollDown(false);
      return;
    }
    setCanScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  }, []);

  const resetFilterView = useCallback(() => {
    setDisplayLimit(PAGE_SIZE);
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTop = 0;
    }
  }, []);

  const handleClose = useCallback(() => {
    setSelectedCategory(firstCategoryName);
    setSearchQuery("");
    setSelectedChar(null);
    resetFilterView();
    onClose();
  }, [firstCategoryName, onClose, resetFilterView]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    resetFilterView();
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    resetFilterView();
  };

  const categoryFilterItems: SearchableFilterItem[] = useMemo(() => {
    return categories.map((c) => ({
      id: c.name,
      name: c.name,
      count: c.count,
    }));
  }, [categories]);

  const filteredCharacters = useMemo(() => {
    return allCharacters.filter((item) => {
      const matchCat =
        selectedCategory === "All" || item.category === selectedCategory;
      if (!matchCat) return false;
      return matchesCharacterQuery(item, searchQuery);
    });
  }, [allCharacters, searchQuery, selectedCategory]);

  const visibleCharacters = useMemo(() => {
    return filteredCharacters.slice(0, displayLimit);
  }, [filteredCharacters, displayLimit]);

  const activeSelectedChar = useMemo(() => {
    if (filteredCharacters.length === 0) return null;
    if (
      selectedChar &&
      filteredCharacters.some((c) => c.unicode === selectedChar.unicode)
    ) {
      return selectedChar;
    }
    return filteredCharacters[0];
  }, [filteredCharacters, selectedChar]);

  useEffect(() => {
    const id = window.requestAnimationFrame(updateScrollIndicator);
    return () => window.cancelAnimationFrame(id);
  }, [isOpen, visibleCharacters.length, isLoading, updateScrollIndicator]);

  useEffect(() => {
    if (!shouldScrollSelectedIntoViewRef.current) return;
    shouldScrollSelectedIntoViewRef.current = false;
    selectedRowRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeSelectedChar]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    updateScrollIndicator();
    const nearBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 150;
    if (nearBottom && displayLimit < filteredCharacters.length) {
      setDisplayLimit((prev) =>
        Math.min(prev + PAGE_SIZE, filteredCharacters.length),
      );
    }
  };

  const handleCopy = useCallback((text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
      copyTimerRef.current = null;
    }, 1500);
  }, []);

  const handleSelectAndInsert = useCallback(
    (item: SpecialCharacterItem) => {
      onInsert(item.char);
      if (!keepOpen) {
        handleClose();
      }
    },
    [onInsert, keepOpen, handleClose],
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        activeEl.getAttribute("data-category-search") === "true"
      ) {
        return;
      }

      if (e.key === "Enter") {
        if (activeSelectedChar) {
          e.preventDefault();
          e.stopPropagation();
          handleSelectAndInsert(activeSelectedChar);
        }
        return;
      }

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (filteredCharacters.length === 0) return;
        e.preventDefault();
        const currentIdx = filteredCharacters.findIndex(
          (c) => c.unicode === activeSelectedChar?.unicode,
        );
        const nextIdx =
          e.key === "ArrowDown"
            ? currentIdx < filteredCharacters.length - 1
              ? currentIdx + 1
              : 0
            : currentIdx > 0
              ? currentIdx - 1
              : filteredCharacters.length - 1;
        const nextItem = filteredCharacters[nextIdx];
        if (nextItem) {
          if (nextIdx >= displayLimit) {
            setDisplayLimit(Math.min(nextIdx + PAGE_SIZE, filteredCharacters.length));
          }
          shouldScrollSelectedIntoViewRef.current = true;
          setSelectedChar(nextItem);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isOpen,
    activeSelectedChar,
    filteredCharacters,
    displayLimit,
    handleSelectAndInsert,
  ]);

  const activeDisplayHtml = activeSelectedChar
    ? getDisplayHtmlCode(activeSelectedChar)
    : "";
  const activeFormattedDesc = activeSelectedChar
    ? formatCharacterDescription(activeSelectedChar.description)
    : "";

  const filterSummaryText =
    catalog && !loadError
      ? `Showing ${filteredCharacters.length.toLocaleString()} of ${allCharacters.length.toLocaleString()}`
      : null;

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={handleClose}
      title="Insert Character"
      subtitle="Search and insert invisible, bidirectional, and special Unicode characters."
      icon={<Omega className="w-5 h-5 text-[var(--accent)]" />}
      maxWidthClass="max-w-4xl"
      badge={
        catalog ? (
          <span className="text-[0.625rem] px-2 py-0.5 rounded-sm bg-[var(--accent)]/15 text-[var(--accent)] font-medium tabular-nums">
            {allCharacters.length.toLocaleString()} Characters
          </span>
        ) : undefined
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="text-xs text-[var(--text-muted)] truncate min-w-0 flex-1">
            {activeSelectedChar ? (
              <span className="font-mono">
                <strong className="text-[var(--accent)] font-semibold">
                  {activeSelectedChar.unicode}
                </strong>
                <span className="text-[var(--text-main)] font-sans ml-1.5">
                  {activeFormattedDesc}
                </span>{" "}
                <span>({activeDisplayHtml})</span>
                <span className="ml-2 text-[0.625rem] text-[var(--text-subtle)] font-sans">
                  [{activeSelectedChar.category}]
                </span>
              </span>
            ) : (
              "Click any character to select"
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label
              className="flex items-center gap-1.5 text-[0.6875rem] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer select-none transition-colors"
              title="Keep this dialog open after inserting a character"
            >
              <input
                type="checkbox"
                checked={keepOpen}
                onChange={(e) => setKeepOpen(e.target.checked)}
                className="w-3.5 h-3.5 rounded-xs accent-[var(--accent)] cursor-pointer"
              />
              <span>Keep open</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={handleClose}
                className="px-3.5 py-1.5 rounded-sm border border-[var(--border-color)] text-xs text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                disabled={!activeSelectedChar}
                onClick={() =>
                  activeSelectedChar && handleSelectAndInsert(activeSelectedChar)
                }
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-sm bg-accent text-accent-contrast text-xs font-semibold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
                <span>Insert (Enter)</span>
              </button>
            </div>
          </div>
        </div>
      }
    >
      {/* Search Bar & Reusable Category Filter Dropdown */}
      <div className="px-5 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-2.5 bg-[var(--bg-app)]/50 shrink-0">
        <TextInput
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder={"Search by Unicode (U+200B), description, HTML (&#8203;)..."}
          leadingIcon={<Search className="w-3.5 h-3.5" />}
          trailing={
            searchQuery ? (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                title="Clear search"
                aria-label="Clear search"
                className="p-0.5 rounded-xs text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            ) : undefined
          }
          containerClassName="flex-1"
          aria-label="Search special characters"
        />

        {filterSummaryText && (
          <span
            data-testid="insert-char-filter-count"
            className="hidden sm:inline text-[0.6875rem] text-[var(--text-muted)] whitespace-nowrap tabular-nums"
          >
            {filterSummaryText}
          </span>
        )}

        <SearchableFilterDropdown
          items={categoryFilterItems}
          selectedId={selectedCategory}
          onSelect={handleCategoryChange}
          allOptionLabel="All Categories"
          allCount={allCharacters.length}
          searchPlaceholder="Search category..."
        />
      </div>

      {/* Main Table / Grid with scroll fade indicator */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={tableContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto min-h-0"
        >
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
              <span>Loading Unicode character catalog...</span>
            </div>
          ) : loadError ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-[var(--status-danger-text)] px-4 text-center">
              <AlertCircle className="w-5 h-5" />
              <span>{loadError}</span>
              <button
                onClick={() => {
                  setLoadError(null);
                  setRetryToken((t) => t + 1);
                }}
                className="px-3 py-1.5 rounded-sm border border-[var(--border-color)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : filteredCharacters.length === 0 ? (
            <div className="py-16 text-center text-xs text-[var(--text-muted)]">
              No special characters found matching your search.
            </div>
          ) : (
            <>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[var(--bg-toolbar)] text-[var(--text-muted)] sticky top-0 z-10 border-b border-[var(--border-color)] shadow-2xs">
                  <tr>
                    <th className="py-2 px-3 font-semibold w-24">Unicode</th>
                    <th className="py-2 px-3 font-semibold">Description</th>
                    {showCategoryColumn && (
                      <th className="py-2 px-3 font-semibold w-36">Category</th>
                    )}
                    <th className="py-2 px-3 font-semibold w-36">HTML Code</th>
                    <th className="py-2 px-3 font-semibold w-28 text-center">
                      Example
                    </th>
                    <th className="py-2 px-3 font-semibold w-28 text-center">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleCharacters.map((item) => {
                    const isSelected =
                      activeSelectedChar?.unicode === item.unicode;
                    const formattedDesc = formatCharacterDescription(
                      item.description,
                    );
                    const usageHint = getCharacterUsageHint(item.unicode);
                    const namedHtml = getNamedHtmlEntity(item);
                    const displayHtml = namedHtml ?? item.html;
                    const hasNumericAlt =
                      namedHtml !== null && namedHtml !== item.html;
                    const htmlCopyKey = `${item.unicode}-html`;
                    const charCopyKey = `${item.unicode}-char`;
                    const isHtmlCopied = copiedKey === htmlCopyKey;
                    const isCharCopied = copiedKey === charCopyKey;
                    const useProportionalGlyph = isDefaultCharExample(item);

                    return (
                      <tr
                        key={`${item.unicode}-${item.description}`}
                        ref={isSelected ? selectedRowRef : undefined}
                        onClick={() => setSelectedChar(item)}
                        onDoubleClick={() => handleSelectAndInsert(item)}
                        className={`transition-colors cursor-pointer group ${
                          isSelected
                            ? "bg-[var(--accent)]/10 text-[var(--text-highlight)]"
                            : "hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)]"
                        }`}
                      >
                        <td
                          className={`py-2 px-3 font-mono tabular-nums ${
                            isSelected
                              ? "text-[var(--accent)] font-semibold"
                              : "text-[var(--text-muted)] font-medium"
                          }`}
                        >
                          {item.unicode}
                        </td>
                        <td className="py-2 px-3 min-w-0">
                          <div
                            className={`leading-snug ${
                              isSelected
                                ? "font-semibold text-[var(--text-highlight)]"
                                : "font-medium text-[var(--text-main)]"
                            }`}
                          >
                            {formattedDesc}
                          </div>
                          {usageHint && (
                            <div className="text-[0.6875rem] text-[var(--text-muted)] font-normal leading-tight mt-0.5">
                              {usageHint}
                            </div>
                          )}
                        </td>
                        {showCategoryColumn && (
                          <td className="py-2 px-3 text-[0.6875rem] text-[var(--text-muted)]">
                            <span className="px-1.5 py-0.5 rounded-xs bg-[var(--bg-app)] border border-[var(--border-subtle)] inline-block">
                              {item.category}
                            </span>
                          </td>
                        )}
                        <td className="py-2 px-3 font-mono text-[var(--text-muted)]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(displayHtml, htmlCopyKey);
                            }}
                            title={`Copy HTML code (${displayHtml})`}
                            aria-label={`Copy HTML code ${displayHtml}`}
                            className="inline-flex items-center gap-1.5 text-left hover:text-[var(--text-main)] transition-colors cursor-pointer"
                          >
                            <span className="inline-flex flex-col leading-tight">
                              <span
                                className={
                                  namedHtml
                                    ? "text-[var(--text-main)]"
                                    : undefined
                                }
                              >
                                {displayHtml}
                              </span>
                              {hasNumericAlt && (
                                <span className="text-[0.625rem] text-[var(--text-subtle)]">
                                  {item.html}
                                </span>
                              )}
                            </span>
                            {isHtmlCopied ? (
                              <Check className="w-3 h-3 shrink-0 text-[var(--status-success-text)]" />
                            ) : (
                              <Copy className="w-2.5 h-2.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity" />
                            )}
                          </button>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-sm bg-[var(--bg-app)] border border-[var(--border-color)] inline-flex items-center justify-center min-w-[3.25rem] gap-1">
                            {useProportionalGlyph ? (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="font-mono text-[0.6875rem] text-[var(--text-subtle)] select-none"
                                >
                                  [
                                </span>
                                <span className="font-sans text-[0.9375rem] leading-none font-normal text-[var(--text-highlight)]">
                                  {item.char}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="font-mono text-[0.6875rem] text-[var(--text-subtle)] select-none"
                                >
                                  ]
                                </span>
                              </>
                            ) : (
                              <span className="font-mono text-[0.6875rem] font-semibold text-[var(--text-main)]">
                                {item.example}
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectAndInsert(item);
                              }}
                              className={`px-2.5 py-1 text-[0.6875rem] rounded-sm transition-colors cursor-pointer ${
                                isSelected
                                  ? "bg-accent text-accent-contrast font-semibold hover:opacity-90"
                                  : "bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-color)] font-medium hover:bg-accent hover:text-accent-contrast hover:border-transparent"
                              }`}
                            >
                              Insert
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopy(item.char, charCopyKey);
                              }}
                              title="Copy character"
                              aria-label={`Copy character ${formattedDesc}`}
                              className={`p-1 rounded-sm transition-colors cursor-pointer border ${
                                isSelected
                                  ? "bg-[var(--accent)]/12 border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent)]/20"
                                  : "bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)]"
                              }`}
                            >
                              {isCharCopied ? (
                                <Check className="w-3 h-3 text-[var(--status-success-text)]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Showing status / load more indicator */}
              {visibleCharacters.length < filteredCharacters.length && (
                <div className="py-3 text-center text-[0.6875rem] text-[var(--text-muted)] bg-[var(--bg-surface)]/50 tabular-nums">
                  Showing {visibleCharacters.length.toLocaleString()} of{" "}
                  {filteredCharacters.length.toLocaleString()} characters
                  (scroll down to load more)
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom fade indicator when more rows are scrollable below */}
        {canScrollDown && (
          <div
            aria-hidden="true"
            data-testid="insert-char-scroll-fade"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--bg-surface)] to-transparent"
          />
        )}
      </div>
    </ModalWrapper>
  );
};
