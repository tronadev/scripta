import React, { useState, useCallback, useMemo, lazy, Suspense } from "react";
import { Omega, Smile, CornerDownLeft, Loader2 } from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { SegmentedControl } from "../../../shared/components/SegmentedControl";
import type { SegmentedControlOption } from "../../../shared/components/SegmentedControl";
import { useIsMobileViewport } from "../../../shared/hooks/useViewportMode";
import { SpecialCharactersTab } from "./insert/SpecialCharactersTab";
import type {
  InsertPickerSelection,
  InsertPickerTab,
} from "./insert/insertPicker.types";

const EmoticonsTab = lazy(() =>
  import("./insert/EmoticonsTab").then((m) => ({ default: m.EmoticonsTab })),
);

export interface InsertCharacterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (text: string) => void;
  initialTab?: InsertPickerTab;
}

const TAB_OPTIONS: readonly SegmentedControlOption<InsertPickerTab>[] = [
  {
    value: "characters",
    label: "Characters",
    icon: <Omega className="w-3.5 h-3.5" />,
  },
  {
    value: "emoticons",
    label: "Emoticons",
    icon: <Smile className="w-3.5 h-3.5" />,
  },
];

const TAB_META: Record<
  InsertPickerTab,
  {
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    unitLabel: string;
    unitSingular: string;
    emptySelectionLabel: string;
  }
> = {
  characters: {
    title: "Insert Character",
    subtitle:
      "Search and insert invisible, bidirectional, and special Unicode characters.",
    icon: <Omega className="w-5 h-5 text-[var(--accent)]" />,
    unitLabel: "Characters",
    unitSingular: "Character",
    emptySelectionLabel: "Click any character to select",
  },
  emoticons: {
    title: "Insert Emoticon",
    subtitle:
      "Search and insert Japanese kaomoji, classic ASCII, and text faces.",
    icon: <Smile className="w-5 h-5 text-[var(--accent)]" />,
    unitLabel: "Emoticons",
    unitSingular: "Emoticon",
    emptySelectionLabel: "Select any emoticon",
  },
};

export const InsertCharacterModal: React.FC<InsertCharacterModalProps> = ({
  isOpen,
  onClose,
  onInsert,
  initialTab = "characters",
}) => {
  const isMobile = useIsMobileViewport();

  const [activeTab, setActiveTab] = useState<InsertPickerTab>(initialTab);
  const [keepOpen, setKeepOpen] = useState(false);
  const [selection, setSelection] = useState<InsertPickerSelection | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [hasOpenedEmoticons, setHasOpenedEmoticons] = useState(
    initialTab === "emoticons",
  );
  const [prevSync, setPrevSync] = useState<{
    isOpen: boolean;
    initialTab: InsertPickerTab;
  }>({ isOpen, initialTab });

  // Sync active tab when modal re-opens or initialTab changes (React-recommended pattern)
  if (
    prevSync.isOpen !== isOpen ||
    prevSync.initialTab !== initialTab
  ) {
    setPrevSync({ isOpen, initialTab });
    if (isOpen) {
      setActiveTab(initialTab);
      setSelection(null);
      setTotalCount(null);
      if (initialTab === "emoticons") {
        setHasOpenedEmoticons(true);
      }
    }
  }

  const handleTabChange = useCallback((tab: InsertPickerTab) => {
    setActiveTab(tab);
    setSelection(null);
    setTotalCount(null);
    if (tab === "emoticons") {
      setHasOpenedEmoticons(true);
    }
  }, []);

  const handleClose = useCallback(() => {
    setSelection(null);
    onClose();
  }, [onClose]);

  const handleInsertValue = useCallback(
    (value: string) => {
      onInsert(value);
      if (!keepOpen) {
        handleClose();
      }
    },
    [onInsert, keepOpen, handleClose],
  );

  const handleFooterInsert = useCallback(() => {
    if (!selection) return;
    if (selection.onInsert) {
      selection.onInsert();
    } else {
      handleInsertValue(selection.value);
    }
  }, [selection, handleInsertValue]);

  const meta: {
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    unitLabel: string;
    unitSingular: string;
    emptySelectionLabel: string;
  } = TAB_META[activeTab];

  const tabSwitcher = useMemo(
    () => (
      <SegmentedControl
        options={TAB_OPTIONS}
        value={activeTab}
        onChange={handleTabChange}
        ariaLabel="Insert picker mode"
        size="sm"
        fullWidth={isMobile}
      />
    ),
    [activeTab, handleTabChange, isMobile],
  );

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={handleClose}
      title={meta.title}
      subtitle={meta.subtitle}
      icon={meta.icon}
      maxWidthClass="max-w-4xl"
      headerTrailing={!isMobile ? tabSwitcher : undefined}
      badge={
        totalCount !== null ? (
          <span className="text-[0.625rem] px-2 py-0.5 rounded-sm bg-[var(--accent)]/15 text-[var(--accent)] font-medium tabular-nums">
            {totalCount.toLocaleString()}{" "}
            {totalCount === 1 ? meta.unitSingular : meta.unitLabel}
          </span>
        ) : undefined
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] min-w-0 flex-1">
            <div className="truncate min-w-0 flex-1">
              {selection ? selection.summary : meta.emptySelectionLabel}
            </div>
            {selection?.actions}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label
              className="flex items-center gap-1.5 text-[0.6875rem] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer select-none transition-colors"
              title="Keep this dialog open after inserting"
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
                type="button"
                onClick={handleClose}
                className="px-3.5 py-1.5 rounded-sm border border-[var(--border-color)] text-xs text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!selection}
                onClick={handleFooterInsert}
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
      {/* Mobile full-width mode switcher below header */}
      {isMobile && (
        <div className="px-5 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-toolbar)]/40 shrink-0">
          {tabSwitcher}
        </div>
      )}

      {/* Keep mounted tab state while only loading EmoticonsTab on demand */}
      <div
        className={
          activeTab === "characters"
            ? "flex-1 flex flex-col min-h-0"
            : "hidden"
        }
      >
        <SpecialCharactersTab
          isActive={isOpen && activeTab === "characters"}
          onInsertValue={handleInsertValue}
          onSelectionChange={setSelection}
          onTotalCountChange={setTotalCount}
        />
      </div>

      {hasOpenedEmoticons && (
        <div
          className={
            activeTab === "emoticons"
              ? "flex-1 flex flex-col min-h-0"
              : "hidden"
          }
        >
          <Suspense
            fallback={
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
                <span>Loading emoticon picker...</span>
              </div>
            }
          >
            <EmoticonsTab
              isActive={isOpen && activeTab === "emoticons"}
              onInsertValue={handleInsertValue}
              onSelectionChange={setSelection}
              onTotalCountChange={setTotalCount}
            />
          </Suspense>
        </div>
      )}
    </ModalWrapper>
  );
};
