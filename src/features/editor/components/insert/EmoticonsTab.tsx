import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  Search,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  X,
  Star,
  Clock,
  Smile,
} from "lucide-react";
import { SearchableFilterDropdown } from "../../../../shared/components/SearchableFilterDropdown";
import type { SearchableFilterItem } from "../../../../shared/components/SearchableFilterDropdown";
import { TextInput } from "../../../../shared/components/TextInput";
import { EmptyState } from "../../../../shared/components/EmptyState";
import {
  useIsMobileViewport,
  useIsTouchInput,
} from "../../../../shared/hooks/useViewportMode";
import { loadEmoticons } from "../../../../core/data/emoticons";
import type { EmoticonItem } from "../../../../core/data/emoticons";
import {
  EMOTICON_VIRTUAL_CATEGORIES,
  QUICK_EMOTICON_CATEGORIES,
  filterEmoticons,
} from "../../services/emoticonSearch";
import {
  loadFavoriteEmoticons,
  loadRecentEmoticons,
  recordRecentEmoticon,
  toggleFavoriteEmoticon,
} from "../../services/emoticonPreferences";
import { useInsertCatalog } from "../../hooks/useInsertCatalog";
import { useCopyFeedback } from "../../hooks/useCopyFeedback";
import type { InsertPickerTabProps } from "./insertPicker.types";

const PAGE_SIZE = 120;

export const EmoticonsTab: React.FC<InsertPickerTabProps> = ({
  isActive,
  onInsertValue,
  onSelectionChange,
  onTotalCountChange,
}) => {
  const { catalog, isLoading, error, retry } = useInsertCatalog(
    loadEmoticons,
    isActive,
  );
  const { copiedKey, copyText } = useCopyFeedback();
  const isTouch = useIsTouchInput();
  const isMobile = useIsMobileViewport();
  const useCompactTouchActions = isTouch || isMobile;

  const allEmoticons = useMemo(() => catalog?.items ?? [], [catalog]);
  const categories = useMemo(() => catalog?.categories ?? [], [catalog]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>(
    EMOTICON_VIRTUAL_CATEGORIES.ALL,
  );
  const [selectedItem, setSelectedItem] = useState<EmoticonItem | null>(null);
  const [displayLimit, setDisplayLimit] = useState<number>(PAGE_SIZE);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const [recentTexts, setRecentTexts] = useState<string[]>(() =>
    loadRecentEmoticons(),
  );
  const [favoriteTexts, setFavoriteTexts] = useState<string[]>(() =>
    loadFavoriteEmoticons(),
  );

  const favoriteSet = useMemo(() => new Set(favoriteTexts), [favoriteTexts]);

  const selectedCardRef = useRef<HTMLButtonElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollSelectedIntoViewRef = useRef(false);

  useEffect(() => {
    if (!isActive) return;
    onTotalCountChange(catalog ? catalog.items.length : null);
  }, [isActive, catalog, onTotalCountChange]);

  const updateScrollIndicator = useCallback(() => {
    const el = gridContainerRef.current;
    if (!el) {
      setCanScrollDown(false);
      return;
    }
    setCanScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  }, []);

  const resetFilterView = useCallback(() => {
    setDisplayLimit(PAGE_SIZE);
    if (gridContainerRef.current) {
      gridContainerRef.current.scrollTop = 0;
    }
  }, []);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    resetFilterView();
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    resetFilterView();
  };

  const handleToggleFavorite = useCallback((text: string) => {
    setFavoriteTexts((prev) => toggleFavoriteEmoticon(text, prev));
  }, []);

  const handleInsertEmoticon = useCallback(
    (item: EmoticonItem) => {
      setRecentTexts((prev) => recordRecentEmoticon(item.text, prev));
      onInsertValue(item.text);
    },
    [onInsertValue],
  );

  const categoryFilterItems: SearchableFilterItem[] = useMemo(() => {
    const virtualItems: SearchableFilterItem[] = [
      {
        id: EMOTICON_VIRTUAL_CATEGORIES.RECENT,
        name: "Recent",
        count: recentTexts.length,
        icon: <Clock className="w-3 h-3 text-[var(--accent-blue)]" />,
      },
      {
        id: EMOTICON_VIRTUAL_CATEGORIES.FAVORITES,
        name: "Favorites",
        count: favoriteTexts.length,
        icon: <Star className="w-3 h-3 text-[var(--accent-yellow)]" />,
      },
    ];
    const domainItems: SearchableFilterItem[] = categories.map((c) => ({
      id: c.name,
      name: c.name,
      count: c.count,
    }));
    return [...virtualItems, ...domainItems];
  }, [categories, recentTexts.length, favoriteTexts.length]);

  const quickChips = useMemo(() => {
    const availableCategoryNames = new Set(categories.map((c) => c.name));
    const chips: Array<{ id: string; label: string; icon?: React.ReactNode }> = [
      { id: EMOTICON_VIRTUAL_CATEGORIES.ALL, label: "All" },
    ];
    if (recentTexts.length > 0) {
      chips.push({
        id: EMOTICON_VIRTUAL_CATEGORIES.RECENT,
        label: "Recent",
        icon: <Clock className="w-3 h-3" />,
      });
    }
    if (favoriteTexts.length > 0) {
      chips.push({
        id: EMOTICON_VIRTUAL_CATEGORIES.FAVORITES,
        label: "Favorites",
        icon: <Star className="w-3 h-3" />,
      });
    }
    for (const name of QUICK_EMOTICON_CATEGORIES) {
      if (availableCategoryNames.has(name)) {
        chips.push({ id: name, label: name });
      }
    }
    return chips;
  }, [categories, recentTexts.length, favoriteTexts.length]);

  const filteredEmoticons = useMemo(() => {
    return filterEmoticons(allEmoticons, {
      category: selectedCategory,
      query: searchQuery,
      recentTexts,
      favoriteSet,
    });
  }, [allEmoticons, selectedCategory, searchQuery, recentTexts, favoriteSet]);

  const visibleEmoticons = useMemo(() => {
    return filteredEmoticons.slice(0, displayLimit);
  }, [filteredEmoticons, displayLimit]);

  const activeSelectedItem = useMemo(() => {
    if (filteredEmoticons.length === 0) return null;
    if (
      selectedItem &&
      filteredEmoticons.some((item) => item.id === selectedItem.id)
    ) {
      return selectedItem;
    }
    return filteredEmoticons[0];
  }, [filteredEmoticons, selectedItem]);

  useEffect(() => {
    if (!isActive) return;
    if (!activeSelectedItem) {
      onSelectionChange(null);
      return;
    }
    const isFav = favoriteSet.has(activeSelectedItem.text);
    const copyKey = `footer-${activeSelectedItem.id}`;
    const isCopied = copiedKey === copyKey;

    onSelectionChange({
      value: activeSelectedItem.text,
      onInsert: () => handleInsertEmoticon(activeSelectedItem),
      summary: (
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span className="font-sans text-[0.8125rem] text-[var(--text-highlight)] whitespace-nowrap">
            {activeSelectedItem.text}
          </span>
          {activeSelectedItem.label && (
            <span className="text-[var(--text-main)] font-sans truncate">
              {activeSelectedItem.label}
            </span>
          )}
          <span className="hidden sm:inline text-[0.625rem] text-[var(--text-subtle)] font-sans shrink-0">
            [{activeSelectedItem.category}]
          </span>
        </span>
      ),
      actions: (
        <div className="inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleToggleFavorite(activeSelectedItem.text)}
            title={isFav ? "Remove from Favorites" : "Add to Favorites"}
            aria-label={isFav ? "Remove from Favorites" : "Add to Favorites"}
            className={`p-1 rounded-sm border transition-colors cursor-pointer ${
              isFav
                ? "bg-[var(--status-warning-bg)] border-[var(--status-warning-border)] text-[var(--accent-yellow)]"
                : "bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)]"
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${isFav ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => copyText(activeSelectedItem.text, copyKey)}
            title="Copy emoticon"
            aria-label="Copy selected emoticon"
            className="p-1 rounded-sm border bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-[var(--status-success-text)]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      ),
    });
  }, [
    isActive,
    activeSelectedItem,
    favoriteSet,
    copiedKey,
    copyText,
    handleToggleFavorite,
    handleInsertEmoticon,
    onSelectionChange,
  ]);

  useEffect(() => {
    const id = window.requestAnimationFrame(updateScrollIndicator);
    return () => window.cancelAnimationFrame(id);
  }, [isActive, visibleEmoticons.length, isLoading, updateScrollIndicator]);

  useEffect(() => {
    if (!shouldScrollSelectedIntoViewRef.current) return;
    shouldScrollSelectedIntoViewRef.current = false;
    selectedCardRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeSelectedItem]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    updateScrollIndicator();
    const nearBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 150;
    if (nearBottom && displayLimit < filteredEmoticons.length) {
      setDisplayLimit((prev) =>
        Math.min(prev + PAGE_SIZE, filteredEmoticons.length),
      );
    }
  };

  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        activeEl.getAttribute("data-category-search") === "true"
      ) {
        return;
      }

      if (e.key === "Enter") {
        if (activeSelectedItem) {
          e.preventDefault();
          e.stopPropagation();
          handleInsertEmoticon(activeSelectedItem);
        }
        return;
      }

      const isTextInputFocused =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement;

      if (
        (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
        isTextInputFocused
      ) {
        return;
      }

      if (
        e.key === "ArrowRight" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowUp"
      ) {
        if (filteredEmoticons.length === 0) return;
        e.preventDefault();
        const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        const currentIdx = filteredEmoticons.findIndex(
          (item) => item.id === activeSelectedItem?.id,
        );
        const nextIdx =
          (currentIdx + delta + filteredEmoticons.length) %
          filteredEmoticons.length;
        const nextItem = filteredEmoticons[nextIdx];
        if (nextItem) {
          if (nextIdx >= displayLimit) {
            setDisplayLimit(
              Math.min(nextIdx + PAGE_SIZE, filteredEmoticons.length),
            );
          }
          shouldScrollSelectedIntoViewRef.current = true;
          setSelectedItem(nextItem);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isActive,
    activeSelectedItem,
    filteredEmoticons,
    displayLimit,
    handleInsertEmoticon,
  ]);

  const filterSummaryText =
    catalog && !error
      ? `Showing ${filteredEmoticons.length.toLocaleString()} of ${allEmoticons.length.toLocaleString()}`
      : null;

  const emptyStateProps = useMemo(() => {
    if (selectedCategory === EMOTICON_VIRTUAL_CATEGORIES.RECENT && !searchQuery.trim()) {
      return {
        icon: <Clock className="w-6 h-6 stroke-[1.25]" />,
        title: "No recent emoticons yet",
        description: "Emoticons you insert will appear here for quick access.",
      };
    }
    if (selectedCategory === EMOTICON_VIRTUAL_CATEGORIES.FAVORITES && !searchQuery.trim()) {
      return {
        icon: <Star className="w-6 h-6 stroke-[1.25]" />,
        title: "No favorites yet",
        description: "Select any emoticon and press the star icon to pin it here.",
      };
    }
    return {
      icon: <Smile className="w-6 h-6 stroke-[1.25]" />,
      title: "No matching emoticons",
      description: "Try searching by mood, action, or tag like lenny, shrug, or cat.",
    };
  }, [selectedCategory, searchQuery]);

  return (
    <>
      {/* Search Bar & Category Filter */}
      <div className="px-5 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-2.5 bg-[var(--bg-app)]/50 shrink-0">
        <TextInput
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search by mood, name, tag (lenny, shrug, cat, flip)..."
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
          aria-label="Search emoticons"
        />

        {filterSummaryText && (
          <span
            data-testid="insert-emoticon-filter-count"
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
          allCount={allEmoticons.length}
          searchPlaceholder="Search category..."
        />
      </div>

      {/* Horizontal Quick Category Chips */}
      {catalog && !error && (
        <div
          role="tablist"
          aria-label="Quick emoticon categories"
          className="px-5 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-toolbar)]/50 flex items-center gap-1.5 overflow-x-auto shrink-0 no-scrollbar"
        >
          {quickChips.map((chip) => {
            const isChipActive = selectedCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={isChipActive}
                onClick={() => handleCategoryChange(chip.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border text-[0.6875rem] whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  isChipActive
                    ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)] font-medium"
                    : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)]"
                }`}
              >
                {chip.icon}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Emoticon Chip Grid with scroll fade indicator */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={gridContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto min-h-0"
        >
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
              <span>Loading emoticon catalog...</span>
            </div>
          ) : error ? (
            <EmptyState
              tone="danger"
              icon={<AlertCircle className="w-6 h-6 stroke-[1.5]" />}
              title="Failed to load emoticons"
              description={error}
              actions={
                <button
                  type="button"
                  onClick={retry}
                  className="px-3 py-1.5 rounded-sm border border-[var(--border-color)] text-xs text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          ) : filteredEmoticons.length === 0 ? (
            <EmptyState
              icon={emptyStateProps.icon}
              title={emptyStateProps.title}
              description={emptyStateProps.description}
            />
          ) : (
            <div className="p-4 flex flex-col gap-3">
              <div
                className="flex flex-wrap gap-1.5 content-start"
                data-testid="emoticon-grid"
              >
                {visibleEmoticons.map((item) => {
                  const isSelected = activeSelectedItem?.id === item.id;
                  const isFav = favoriteSet.has(item.text);
                  const cardCopyKey = `card-${item.id}`;
                  const isCardCopied = copiedKey === cardCopyKey;

                  return (
                    <div key={item.id} className="relative group">
                      <button
                        ref={isSelected ? selectedCardRef : undefined}
                        type="button"
                        onClick={() => setSelectedItem(item)}
                        onDoubleClick={() => handleInsertEmoticon(item)}
                        title={
                          item.label
                            ? `${item.label} (${item.category})`
                            : item.category
                        }
                        aria-pressed={isSelected}
                        className={`inline-flex items-center justify-center rounded-sm border font-sans text-[0.875rem] leading-none whitespace-nowrap transition-colors cursor-pointer ${
                          useCompactTouchActions
                            ? "min-h-[2.5rem] px-3"
                            : "min-h-[2.125rem] px-2.5"
                        } ${
                          isSelected
                            ? "bg-[var(--accent)]/14 border-[var(--accent)] text-[var(--text-highlight)] font-medium"
                            : "bg-[var(--bg-app)] border-[var(--border-subtle)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:border-[var(--border-color)]"
                        }`}
                      >
                        <span>{item.text}</span>
                        {isFav && (
                          <Star
                            aria-hidden="true"
                            className="w-2.5 h-2.5 ml-1.5 shrink-0 fill-current text-[var(--accent-yellow)]"
                          />
                        )}
                      </button>

                      {!useCompactTouchActions && (
                        <div className="absolute -top-1.5 -right-1.5 hidden group-hover:flex group-focus-within:flex items-center gap-0.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-surface-elevated)] shadow-sm p-0.5 z-10">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleFavorite(item.text);
                            }}
                            title={isFav ? "Remove favorite" : "Favorite"}
                            aria-label={
                              isFav
                                ? `Remove ${item.label ?? item.text} from favorites`
                                : `Add ${item.label ?? item.text} to favorites`
                            }
                            className={`p-0.5 rounded-xs transition-colors cursor-pointer ${
                              isFav
                                ? "text-[var(--accent-yellow)]"
                                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                            }`}
                          >
                            <Star
                              className={`w-2.5 h-2.5 ${isFav ? "fill-current" : ""}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyText(item.text, cardCopyKey);
                            }}
                            title="Copy emoticon"
                            aria-label={`Copy ${item.label ?? item.text}`}
                            className="p-0.5 rounded-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                          >
                            {isCardCopied ? (
                              <Check className="w-2.5 h-2.5 text-[var(--status-success-text)]" />
                            ) : (
                              <Copy className="w-2.5 h-2.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {visibleEmoticons.length < filteredEmoticons.length ? (
                <div className="py-2 text-center text-[0.6875rem] text-[var(--text-muted)] tabular-nums">
                  Showing {visibleEmoticons.length.toLocaleString()} of{" "}
                  {filteredEmoticons.length.toLocaleString()} emoticons (scroll
                  down to load more)
                </div>
              ) : (
                catalog &&
                catalog.sources.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] text-center text-[0.625rem] text-[var(--text-subtle)]">
                    Sources (MIT):{" "}
                    {catalog.sources.map((s) => s.name).join(" · ")}
                  </div>
                )
              )}
            </div>
          )}
        </div>

        {canScrollDown && (
          <div
            aria-hidden="true"
            data-testid="insert-emoticon-scroll-fade"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[var(--bg-surface)] to-transparent"
          />
        )}
      </div>
    </>
  );
};
