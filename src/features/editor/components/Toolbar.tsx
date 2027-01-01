import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FilePlus,
  FolderOpen,
  Save,
  FileDown,
  Search,
  Undo2,
  Redo2,
  AArrowUp,
  AArrowDown,
  ChevronDown,
  Columns2,
  FileCode,
  Eye,
  Sun,
  Moon,
  Laptop,
  X,
  MoreVertical,
  Lock,
  Unlock,
  WrapText,
  CaseSensitive,
  FoldVertical,
  UnfoldVertical,
  Share2,
  Check,
  AlertCircle,
  Bookmark,
  RotateCcw,
  SmilePlus,
} from "lucide-react";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../workspace/hooks/useWorkspaceVault";
import { ThemeMenuItems } from "../../settings/components/ThemeMenuItems";
import { BookmarkMenuItems } from "./BookmarkMenuItems";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { MobilePopupSurface } from "../../../shared/components/dropdown/MobilePopupSurface";
import { useDropdown } from "../../../shared/components/dropdownContext";
import {
  detectLanguageFromContentDetailed,
  formatLanguageDisplayName,
  shouldSuggestLanguage,
} from "../../../core/utils/fileDetection";
import { getFileIconConfig } from "../../../core/constants/fileTypeIcons";
import { useEditorCommands } from "../hooks/useEditorCommands";
import { canUseSaveFilePicker } from "../../file-system/data/fileSystemApi";
import { COMMANDS, keybindingToString } from "../../../core/commands/registry";
import { useKeybindingStore } from "../../../core/commands/keybindingStore";
import type { CommandId } from "../../../core/commands/types";
import { Z_INDEX } from "../../../core/constants/zIndex";
import {
  shareDocument,
  copyDocumentContent,
  shareApp,
  copyAppLink,
} from "../services/shareService";
import { ShareMenuItems } from "./ShareMenuItems";
import { ConvertCaseMenuItems } from "./ConvertCaseMenuItems";
import { InsertMenuItems } from "./InsertMenuItems";

export const Toolbar: React.FC = () => {
  const [isMobileBookmarksOpen, setIsMobileBookmarksOpen] = useState(false);
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const canUseBookmarks = Boolean(activeTab && activeTab.previewType !== "image");
  const bookmarkCount = canUseBookmarks ? (activeTab?.bookmarks?.length ?? 0) : 0;
  const setLanguageForActiveTab = useEditorStore(
    (s) => s.setLanguageForActiveTab,
  );

  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(
    () => new Set(),
  );
  const [shareFeedback, setShareFeedback] = useState<{
    message: string;
    success: boolean;
  } | null>(null);
  const shareFeedbackTimerRef = useRef<number | null>(null);
  const editorCmds = useEditorCommands();

  useEffect(() => {
    return () => {
      if (shareFeedbackTimerRef.current !== null) {
        window.clearTimeout(shareFeedbackTimerRef.current);
      }
    };
  }, []);

  const showShareFeedback = (message: string, success: boolean) => {
    if (shareFeedbackTimerRef.current !== null) {
      window.clearTimeout(shareFeedbackTimerRef.current);
    }
    setShareFeedback({ message, success });
    shareFeedbackTimerRef.current = window.setTimeout(() => {
      shareFeedbackTimerRef.current = null;
      setShareFeedback(null);
    }, 2500);
  };

  const getFreshActiveTab = () => {
    const store = useEditorStore.getState();
    store.flushCurrentTabContent?.();
    const freshState = useEditorStore.getState();
    return freshState.tabs.find((t) => t.id === freshState.activeTabId);
  };

  const handleShareDocument = async () => {
    const tab = getFreshActiveTab();
    if (!tab) return;
    const res = await shareDocument(tab.name, tab.content);
    if (res.action !== "cancelled") {
      showShareFeedback(res.message, res.success);
    }
  };

  const handleCopyDocumentContent = async () => {
    const tab = getFreshActiveTab();
    if (!tab) return;
    const res = await copyDocumentContent(tab.content);
    showShareFeedback(res.message, res.success);
  };

  const handleShareApp = async () => {
    const res = await shareApp();
    if (res.action !== "cancelled") {
      showShareFeedback(res.message, res.success);
    }
  };

  const handleCopyAppLink = async () => {
    const res = await copyAppLink();
    showShareFeedback(res.message, res.success);
  };

  const createTab = useEditorStore((s) => s.createTab);
  const openFileAction = useEditorStore((s) => s.openFileAction);
  const saveCurrentTab = useEditorStore((s) => s.saveCurrentTab);
  const saveCurrentTabAs = useEditorStore((s) => s.saveCurrentTabAs);
  const isSaveFilePickerSupported = canUseSaveFilePicker();
  const keybindingOverrides = useKeybindingStore((s) => s.overrides);
  const formatCommandTitle = (label: string, commandId: CommandId): string => {
    const kb = Object.prototype.hasOwnProperty.call(
      keybindingOverrides,
      commandId,
    )
      ? keybindingOverrides[commandId]
      : COMMANDS[commandId]?.defaultKeybinding;
    const shortcut = keybindingToString(kb);
    return shortcut ? `${label} (${shortcut})` : label;
  };
  const toggleLockTab = useEditorStore((s) => s.toggleLockTab);
  const toggleSearch = useEditorStore((s) => s.toggleSearch);
  const fontSize = useSettingsStore((s) => s.settings.fontSize);
  const setFontSize = useSettingsStore((s) => s.setFontSize);
  const resetFontSize = useSettingsStore((s) => s.resetFontSize);
  const previewMode = useEditorStore((s) => s.previewMode);
  const setPreviewMode = useEditorStore((s) => s.setPreviewMode);
  const theme = useSettingsStore((s) => s.settings.theme);
  const lineWrapping = useSettingsStore((s) => s.settings.lineWrapping);
  const toggleLineWrapping = useSettingsStore((s) => s.toggleLineWrapping);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspaceId ?? undefined);

  const contentDetection = useMemo(
    () =>
      activeTab?.content && activeTab.previewType !== "image"
        ? detectLanguageFromContentDetailed(activeTab.content)
        : null,
    [activeTab],
  );
  const detected = contentDetection?.language ?? null;
  const suggestionKey =
    activeTab && detected ? `${activeTab.id}-${detected}` : null;
  const detectedLabel = detected ? formatLanguageDisplayName(detected) : "";
  const detectedIconPath = detected
    ? getFileIconConfig(detected, undefined, undefined, "accent").path
    : null;
  const hasSuggestion =
    Boolean(activeTab) &&
    shouldSuggestLanguage({
      filename: activeTab!.name,
      currentLanguage: activeTab!.language,
      previewType: activeTab!.previewType,
      detection: contentDetection,
    }) &&
    suggestionKey !== null &&
    !dismissedSuggestions.has(suggestionKey);

  const dismissSuggestion = () => {
    if (!suggestionKey) return;
    setDismissedSuggestions((prev) => {
      const next = new Set(prev);
      next.add(suggestionKey);
      return next;
    });
  };

  return (
    <div
      style={{ zIndex: Z_INDEX.TOOLBAR }}
      className="h-11 bg-[var(--bg-toolbar)] border-b border-[var(--border-color)] px-2 flex items-center justify-between gap-2 shrink-0 select-none relative"
    >
      {/* Group: File Operations */}
      <div
        className={`flex items-center gap-0.5 transition-opacity ${
          isWorkspaceLocked ? "opacity-40 pointer-events-none" : ""
        }`}
        aria-disabled={isWorkspaceLocked || undefined}
      >
        <button
          onClick={() => createTab()}
          disabled={isWorkspaceLocked}
          className="toolbar-btn disabled:cursor-not-allowed"
          title={
            isWorkspaceLocked
              ? "Unlock workspace to create tabs"
              : formatCommandTitle("New File", "file.new")
          }
        >
          <FilePlus className="w-4 h-4 text-[var(--accent)]" />
        </button>

        <button
          onClick={() => openFileAction()}
          disabled={isWorkspaceLocked}
          className="toolbar-btn disabled:cursor-not-allowed"
          title={
            isWorkspaceLocked
              ? "Unlock workspace to open files"
              : formatCommandTitle("Open File", "file.open")
          }
        >
          <FolderOpen className="w-4 h-4 text-[var(--accent-yellow)]" />
        </button>

        {/* @TODO: Revisit the single Download File fallback once more browsers
            (e.g. Firefox, Safari) support the native File System Access API
            (`showSaveFilePicker`). */}
        <button
          onClick={() => saveCurrentTab()}
          disabled={isWorkspaceLocked}
          className="toolbar-btn disabled:cursor-not-allowed"
          title={formatCommandTitle(
            isSaveFilePickerSupported ? "Save File" : "Download File",
            "file.save",
          )}
        >
          {isSaveFilePickerSupported ? (
            <Save className="w-4 h-4 text-[var(--accent-blue)]" />
          ) : (
            <FileDown className="w-4 h-4 text-[var(--accent-blue)]" />
          )}
        </button>

        {isSaveFilePickerSupported && (
          <button
            onClick={() => saveCurrentTabAs()}
            disabled={isWorkspaceLocked}
            className="toolbar-btn hidden sm:flex disabled:cursor-not-allowed"
            title={formatCommandTitle("Save As...", "file.saveAs")}
          >
            <FileDown className="w-4 h-4 text-[var(--text-muted)]" />
          </button>
        )}

        <div className="w-[1px] h-5 bg-[var(--border-color)] mx-1" />

        {/* Group: Undo & Redo */}
        <button
          onClick={editorCmds.undo}
          disabled={isWorkspaceLocked}
          className="toolbar-btn disabled:cursor-not-allowed"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-4 h-4 text-[var(--text-muted)] hover:text-[var(--text-main)]" />
        </button>

        <button
          onClick={editorCmds.redo}
          disabled={isWorkspaceLocked}
          className="toolbar-btn disabled:cursor-not-allowed"
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-4 h-4 text-[var(--text-muted)] hover:text-[var(--text-main)]" />
        </button>

        <div className="w-[1px] h-5 bg-[var(--border-color)] mx-1" />

        {/* Group: Search & View */}
        <button
          onClick={() => toggleSearch()}
          disabled={isWorkspaceLocked}
          className="toolbar-btn disabled:cursor-not-allowed"
          title="Find / Replace (Alt+F)"
        >
          <Search className="w-4 h-4 text-[var(--accent-purple)]" />
        </button>

        {/* Bookmarks Dropdown Button (Desktop) */}
        {canUseBookmarks && (
          <div className="hidden md:inline-flex">
            <DropdownMenu
              align="left"
              trigger={
                <button
                  className="toolbar-btn flex items-center gap-1 px-2 text-xs relative"
                  title="Line Bookmarks"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {bookmarkCount > 0 && (
                    <span className="text-[0.6875rem] font-medium text-[var(--text-muted)] leading-none tabular-nums">
                      {bookmarkCount}
                    </span>
                  )}
                  <span className="text-[0.5625rem] text-[var(--text-muted)]">
                    ▾
                  </span>
                </button>
              }
            >
              <BookmarkMenuItems controller={editorCmds} />
            </DropdownMenu>
          </div>
        )}

        {/* Insert Dropdown Button (Desktop) */}
        {canUseBookmarks && (
          <div className="hidden md:inline-flex">
            <DropdownMenu
              align="left"
              trigger={
                <button
                  type="button"
                  disabled={isWorkspaceLocked}
                  className="toolbar-btn flex items-center gap-1 px-2 text-xs disabled:cursor-not-allowed"
                  title="Insert Character, Emoticon, or Date Time"
                  aria-label="Insert menu"
                >
                  <SmilePlus className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  <span className="text-[0.5625rem] text-[var(--text-muted)]">
                    ▾
                  </span>
                </button>
              }
            >
              <InsertMenuItems editorCmds={editorCmds} />
            </DropdownMenu>
          </div>
        )}

        <button
          onClick={() => setFontSize(1)}
          disabled={isWorkspaceLocked}
          className="toolbar-btn hidden md:flex disabled:cursor-not-allowed"
          title="Increase Font Size"
        >
          <AArrowUp className="w-4 h-4 text-[var(--text-muted)]" />
        </button>

        <button
          onClick={() => setFontSize(-1)}
          disabled={isWorkspaceLocked}
          className="toolbar-btn hidden md:flex disabled:cursor-not-allowed"
          title="Decrease Font Size"
        >
          <AArrowDown className="w-4 h-4 text-[var(--text-muted)]" />
        </button>

        <div className="w-[1px] h-5 bg-[var(--border-color)] mx-1" />

        {/* Group: Preview Layout Mode Switcher */}
        {/* Desktop: 3-mode segmented control */}
        <div className="hidden md:flex items-center bg-[var(--bg-surface)] p-0.5 rounded-sm border border-[var(--border-color)]">
          <button
            onClick={() => setPreviewMode("editor-only")}
            disabled={isWorkspaceLocked}
            className={`px-2 py-1 rounded-xs text-xs flex items-center gap-1.5 transition-colors disabled:cursor-not-allowed ${
              previewMode === "editor-only"
                ? "bg-[var(--bg-app)] text-[var(--text-highlight)] font-semibold shadow-2xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
            title="Editor Only"
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>Editor</span>
          </button>

          <button
            onClick={() => setPreviewMode("split")}
            disabled={isWorkspaceLocked}
            className={`flex px-2 py-1 rounded-xs text-xs items-center gap-1.5 transition-colors disabled:cursor-not-allowed ${
              previewMode === "split"
                ? "bg-[var(--bg-app)] text-[var(--text-highlight)] font-semibold shadow-2xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
            title="Split Editor & Preview"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          <button
            onClick={() => setPreviewMode("preview-only")}
            disabled={isWorkspaceLocked}
            className={`px-2 py-1 rounded-xs text-xs flex items-center gap-1.5 transition-colors disabled:cursor-not-allowed ${
              previewMode === "preview-only"
                ? "bg-[var(--bg-app)] text-[var(--text-highlight)] font-semibold shadow-2xs"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
            title="Preview Only"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>
        </div>

        {/* Mobile: single compact dropdown showing active icon + label (2 modes) */}
        <div
          className={`md:hidden ${isWorkspaceLocked ? "pointer-events-none opacity-60" : ""}`}
        >
          <DropdownMenu
            align="right"
            mobilePresentation="anchored"
            trigger={
              <button
                type="button"
                disabled={isWorkspaceLocked}
                aria-label={`View mode: ${previewMode === "preview-only" ? "Preview" : "Editor"}`}
                className="h-7 px-2 flex items-center gap-1.5 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-highlight)] whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {previewMode === "preview-only" ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span>Preview</span>
                  </>
                ) : (
                  <>
                    <FileCode className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                    <span>Editor</span>
                  </>
                )}
                <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
              </button>
            }
          >
            <DropdownMenu.Item
              label="Editor"
              icon={<FileCode className="w-3.5 h-3.5" />}
              selected={previewMode !== "preview-only"}
              closeOnSelect={true}
              onSelect={() => setPreviewMode("editor-only")}
            />
            <DropdownMenu.Item
              label="Preview"
              icon={<Eye className="w-3.5 h-3.5" />}
              selected={previewMode === "preview-only"}
              closeOnSelect={true}
              onSelect={() => setPreviewMode("preview-only")}
            />
          </DropdownMenu>
        </div>
      </div>

      {/* Right Side Tools */}
      <div className="flex items-center gap-1.5">
        {/* Smart Language Suggestion Pill (Desktop only directly, or mobile via More) */}
        {hasSuggestion && detected && (
          <div className="hidden md:flex items-center gap-1.5">
            <div className="h-[30px] inline-flex items-center rounded-sm bg-[var(--accent)]/12 border border-[var(--accent)]/35 text-[var(--accent)] overflow-hidden shadow-2xs">
              <button
                onClick={() => setLanguageForActiveTab(detected)}
                className="h-full px-2 flex items-center gap-1.5 text-xs font-medium whitespace-nowrap hover:bg-[var(--accent)]/15 transition-colors cursor-pointer"
                title={`Detected ${detectedLabel} syntax. Click to switch editor syntax mode only (keeps filename unchanged).`}
              >
                {detectedIconPath && (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-3.5 h-3.5 shrink-0"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d={detectedIconPath} />
                  </svg>
                )}
                <span>Use {detectedLabel}</span>
              </button>
              <span
                className="w-px h-4 bg-[var(--accent)]/25 shrink-0"
                aria-hidden="true"
              />
              <button
                onClick={dismissSuggestion}
                className="h-full px-1.5 flex items-center justify-center text-[var(--accent)]/80 hover:text-[var(--text-highlight)] hover:bg-[var(--accent)]/15 transition-colors cursor-pointer"
                title="Dismiss suggestion for this tab"
                aria-label="Dismiss syntax suggestion"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="w-[1px] h-5 bg-[var(--border-color)]" />
          </div>
        )}

        {/* Editor Formatting Tools (Desktop - dimmed & disabled while locked) */}
        <div
          className={`hidden md:flex items-center gap-1.5 transition-opacity ${
            isWorkspaceLocked ? "opacity-40 pointer-events-none" : ""
          }`}
          aria-disabled={isWorkspaceLocked || undefined}
        >
          {/* Word Wrap Toggle */}
          <button
            onClick={toggleLineWrapping}
            disabled={isWorkspaceLocked}
            className={`toolbar-btn flex items-center gap-1 disabled:cursor-not-allowed ${
              lineWrapping && !isWorkspaceLocked
                ? "bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30 font-medium"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
            title={`Word Wrap: ${lineWrapping ? "ON" : "OFF"}`}
          >
            <WrapText className="w-3.5 h-3.5" />
          </button>

          {/* Code Folding Buttons */}
          <div className="flex items-center bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xs p-0.5 gap-0.5">
            <button
              onClick={editorCmds.foldAll}
              disabled={isWorkspaceLocked}
              className="toolbar-btn p-1 h-6 w-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:cursor-not-allowed"
              title="Fold All Code"
            >
              <FoldVertical className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={editorCmds.unfoldAll}
              disabled={isWorkspaceLocked}
              className="toolbar-btn p-1 h-6 w-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:cursor-not-allowed"
              title="Unfold All Code"
            >
              <UnfoldVertical className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Convert Case Dropdown */}
          <DropdownMenu
            align="right"
            trigger={
              <button
                disabled={isWorkspaceLocked}
                className="toolbar-btn flex items-center gap-1 px-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:cursor-not-allowed"
                title="Convert Case to..."
              >
                <CaseSensitive className="w-4 h-4" />
                <span className="text-[0.5625rem]">▾</span>
              </button>
            }
          >
            <ConvertCaseMenuItems editorCmds={editorCmds} />
          </DropdownMenu>
        </div>

        <div className="hidden md:block w-[1px] h-5 bg-[var(--border-color)] mx-0.5" />

        {/* Lock / Unlock Toggle Button (Desktop) */}
        {activeTab && (
          <button
            onClick={() => toggleLockTab(activeTab.id)}
            className={`toolbar-btn hidden md:flex ${
              activeTab.isLocked
                ? "bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border border-[var(--status-warning-border)]"
                : ""
            }`}
            title={
              activeTab.isLocked
                ? "Unlock File (Allow Editing)"
                : "Lock File (Read-Only Mode)"
            }
          >
            {activeTab.isLocked ? (
              <Lock className="w-4 h-4 text-[var(--status-warning-text)]" />
            ) : (
              <Unlock className="w-4 h-4 text-[var(--text-muted)] hover:text-[var(--status-warning-text)]" />
            )}
          </button>
        )}

        <div className="hidden md:block w-[1px] h-5 bg-[var(--border-color)] mx-0.5" />

        {/* Theme Dropdown Menu (Desktop) */}
        <div className="hidden md:block">
          <DropdownMenu
            align="right"
            trigger={
              <button
                className="toolbar-btn flex items-center gap-1 px-1.5 text-xs"
                title={`Theme: ${theme.toUpperCase()}`}
                aria-label={`Theme: ${theme.toUpperCase()}`}
              >
                {theme === "dark" ? (
                  <Moon className="w-4 h-4 text-[var(--accent-purple)]" />
                ) : theme === "light" ? (
                  <Sun className="w-4 h-4 text-[var(--accent-yellow)]" />
                ) : (
                  <Laptop className="w-4 h-4 text-[var(--accent-blue)]" />
                )}
                <span className="text-[0.5625rem] text-[var(--text-muted)]">▾</span>
              </button>
            }
          >
            <ThemeMenuItems />
          </DropdownMenu>
        </div>

        {/* Share Dropdown Menu (Desktop - placed at rightmost edge) */}
        <div className="hidden md:flex items-center relative">
          <DropdownMenu
            align="right"
            trigger={
              <button
                className="toolbar-btn flex items-center gap-1 px-1.5 text-xs relative"
                title="Share Document or App"
              >
                {shareFeedback ? (
                  shareFeedback.success ? (
                    <Check className="w-4 h-4 text-[var(--status-success-text)]" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[var(--status-danger-text)]" />
                  )
                ) : (
                  <Share2 className="w-4 h-4 text-[var(--text-muted)] hover:text-[var(--accent)]" />
                )}
                <span className="text-[0.5625rem] text-[var(--text-muted)]">▾</span>
              </button>
            }
          >
            <ShareMenuItems
              activeTabName={activeTab ? activeTab.name : undefined}
              onShareDocument={handleShareDocument}
              onCopyDocumentContent={handleCopyDocumentContent}
              onShareApp={handleShareApp}
              onCopyAppLink={handleCopyAppLink}
            />
          </DropdownMenu>
        </div>

        {/* Share/Copy Feedback Toast (Desktop & Mobile) */}
        {shareFeedback && (
          <div
            role="status"
            aria-live="polite"
            style={{ zIndex: Z_INDEX.WORKSPACE_FLOATING }}
            className={`absolute right-2 -bottom-8 pointer-events-none whitespace-nowrap px-2 py-0.5 rounded border text-[0.6875rem] shadow-lg animate-in fade-in zoom-in-95 duration-150 ${
              shareFeedback.success
                ? "bg-[var(--status-success-bg)] border-[var(--status-success-border)] text-[var(--status-success-text)]"
                : "bg-[var(--status-danger-bg)] border-[var(--status-danger-border)] text-[var(--status-danger-text)]"
            }`}
          >
            {shareFeedback.message}
          </div>
        )}

        {/* Mobile "More" Menu button */}
        <div className="md:hidden">
          <DropdownMenu
            align="right"
            mobilePresentation="sheet"
            mobileTitle="More Actions"
            trigger={
              <button className="toolbar-btn relative" title="More Options">
                <MoreVertical className="w-4 h-4 text-[var(--text-muted)]" />
                {hasSuggestion && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
                )}
              </button>
            }
          >
            {/* Lock / Unlock active file on mobile */}
            {activeTab && (
              <>
                <DropdownMenu.Item
                  icon={
                    activeTab.isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-[var(--status-warning-text)]" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    )
                  }
                  label={
                    activeTab.isLocked
                      ? "Unlock File (Allow Editing)"
                      : "Lock File (Read-Only)"
                  }
                  onSelect={() => toggleLockTab(activeTab.id)}
                />
                <DropdownMenu.Separator />
              </>
            )}

            {/* Language Switch Suggestion if available */}
            {hasSuggestion && detected && (
              <>
                <DropdownMenu.Item
                  icon={
                    detectedIconPath ? (
                      <svg
                        viewBox="0 0 24 24"
                        className="w-3.5 h-3.5 text-[var(--accent)]"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path d={detectedIconPath} />
                      </svg>
                    ) : undefined
                  }
                  label={`Use ${detectedLabel}`}
                  onSelect={() => setLanguageForActiveTab(detected)}
                />
                <DropdownMenu.Separator />
              </>
            )}

            {/* Inline repeatable Font Size controls (moved off narrow mobile toolbar) */}
            <div className="flex items-center justify-between gap-2 px-4 py-2 min-h-[40px]">
              <div className="flex items-center gap-2.5 min-w-0 text-[0.8125rem] text-[var(--text-main)]">
                <AArrowUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span className="truncate">Font Size</span>
                <span className="text-[0.6875rem] font-mono text-[var(--text-muted)]">
                  {fontSize}px
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFontSize(-1);
                  }}
                  aria-label="Decrease Font Size"
                  title="Decrease Font Size"
                  className="w-8 h-8 rounded-md flex items-center justify-center border border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:scale-95 transition-all cursor-pointer"
                >
                  <AArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFontSize(1);
                  }}
                  aria-label="Increase Font Size"
                  title="Increase Font Size"
                  className="w-8 h-8 rounded-md flex items-center justify-center border border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:scale-95 transition-all cursor-pointer"
                >
                  <AArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    resetFontSize();
                  }}
                  aria-label="Reset Font Size"
                  title="Reset Font Size"
                  className="w-8 h-8 rounded-md flex items-center justify-center border border-[var(--border-color)] bg-[var(--bg-app)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:scale-95 transition-all cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {!isWorkspaceLocked && (
              <>
                {/* Word Wrap Toggle (Mobile) */}
                <DropdownMenu.Item
                  icon={
                    <WrapText className="w-3.5 h-3.5 text-[var(--accent)]" />
                  }
                  label="Word Wrap"
                  checked={lineWrapping}
                  onSelect={toggleLineWrapping}
                />

                {/* Code Folding (Mobile - single row) */}
                <MobileFoldActionsRow
                  onFoldAll={editorCmds.foldAll}
                  onUnfoldAll={editorCmds.unfoldAll}
                />

                {/* Convert Case to Submenu (Mobile Accordion) */}
                <DropdownMenu.Sub
                  label="Convert Case to"
                  icon={
                    <CaseSensitive className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
                  }
                >
                  <ConvertCaseMenuItems editorCmds={editorCmds} />
                </DropdownMenu.Sub>
              </>
            )}

            {/* Insert Submenu (Mobile Accordion) */}
            {canUseBookmarks && (
              <DropdownMenu.Sub
                label="Insert"
                icon={
                  <SmilePlus className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                }
              >
                <InsertMenuItems editorCmds={editorCmds} />
              </DropdownMenu.Sub>
            )}

            {/* Bookmarks (opens its own bottom sheet on mobile) */}
            {canUseBookmarks && (
              <DropdownMenu.Item
                label={`Bookmarks${bookmarkCount > 0 ? ` (${bookmarkCount})` : ""}`}
                icon={<Bookmark className="w-3.5 h-3.5 text-[var(--accent)]" />}
                onSelect={() => setIsMobileBookmarksOpen(true)}
              />
            )}

            <DropdownMenu.Separator />

            {/* Appearance / Theme Accordion Submenu */}
            <DropdownMenu.Sub
              label="Appearance"
              icon={
                theme === "dark" ? (
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
                ) : theme === "light" ? (
                  <Sun className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
                ) : (
                  <Laptop className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                )
              }
              alignGutter
            >
              <ThemeMenuItems />
            </DropdownMenu.Sub>

            {/* Share Submenu (Mobile - at the bottom) */}
            <DropdownMenu.Sub
              label="Share"
              icon={<Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />}
              alignGutter
            >
              <ShareMenuItems
                activeTabName={activeTab ? activeTab.name : undefined}
                onShareDocument={handleShareDocument}
                onCopyDocumentContent={handleCopyDocumentContent}
                onShareApp={handleShareApp}
                onCopyAppLink={handleCopyAppLink}
              />
            </DropdownMenu.Sub>
            </DropdownMenu>
        </div>
      </div>

      {/* Dedicated Mobile Bottom Sheet for Bookmarks */}
      {canUseBookmarks &&
        createPortal(
          <MobilePopupSurface
            isOpen={isMobileBookmarksOpen}
            variant="sheet"
            title={`Bookmarks${bookmarkCount > 0 ? ` (${bookmarkCount})` : ""}`}
            onClose={() => setIsMobileBookmarksOpen(false)}
          >
            <DropdownMenu.Surface
              onClose={() => setIsMobileBookmarksOpen(false)}
            >
              <BookmarkMenuItems controller={editorCmds} />
            </DropdownMenu.Surface>
          </MobilePopupSurface>,
          document.body,
        )}
    </div>
  );
};

interface MobileFoldActionsRowProps {
  onFoldAll: () => void;
  onUnfoldAll: () => void;
}

const MobileFoldActionsRow: React.FC<MobileFoldActionsRowProps> = ({
  onFoldAll,
  onUnfoldAll,
}) => {
  const { close } = useDropdown();

  return (
    <div className="flex items-center gap-2 px-4 py-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onFoldAll();
          close();
        }}
        className="flex-1 h-9 px-3 rounded-md flex items-center justify-center gap-2 text-[0.8125rem] text-[var(--text-main)] border border-[var(--border-color)] bg-[var(--bg-app)] hover:bg-[var(--bg-tab-hover)] active:scale-95 transition-all cursor-pointer"
      >
        <FoldVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
        <span className="truncate">Fold All</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onUnfoldAll();
          close();
        }}
        className="flex-1 h-9 px-3 rounded-md flex items-center justify-center gap-2 text-[0.8125rem] text-[var(--text-main)] border border-[var(--border-color)] bg-[var(--bg-app)] hover:bg-[var(--bg-tab-hover)] active:scale-95 transition-all cursor-pointer"
      >
        <UnfoldVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
        <span className="truncate">Unfold All</span>
      </button>
    </div>
  );
};
