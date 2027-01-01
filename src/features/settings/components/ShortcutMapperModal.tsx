import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  RotateCcw,
  Keyboard,
  Check,
  Trash2,
} from "lucide-react";
import type { CommandId, Keybinding } from "../../../core/commands/types";
import {
  COMMANDS,
  keybindingToString,
  checkBrowserConflict,
} from "../../../core/commands/registry";
import { useKeybindingStore } from "../../../core/commands/keybindingStore";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { dialog } from "../../../shared/dialog/dialogStore";

const CATEGORIES = ["All", "File", "Edit", "View", "Scripts", "Settings"] as const;
const CATEGORY_ORDER = ["File", "Edit", "View", "Scripts", "Settings"] as const;

interface ShortcutMapperModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutMapperModal: React.FC<ShortcutMapperModalProps> = ({
  isOpen,
  onClose,
}) => {
  const overrides = useKeybindingStore((s) => s.overrides);
  const getKeybinding = useKeybindingStore((s) => s.getKeybinding);
  const setKeybinding = useKeybindingStore((s) => s.setKeybinding);
  const resetKeybinding = useKeybindingStore((s) => s.resetKeybinding);
  const resetAll = useKeybindingStore((s) => s.resetAll);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [editingCommandId, setEditingCommandId] = useState<CommandId | null>(
    null,
  );
  const [capturedKeybinding, setCapturedKeybinding] =
    useState<Keybinding | null>(null);
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  // Capture keystrokes when editing
  useEffect(() => {
    if (!editingCommandId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Escape") {
        setEditingCommandId(null);
        setCapturedKeybinding(null);
        setConflictWarning(null);
        return;
      }

      // Ignore pure modifier presses
      if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) {
        return;
      }

      // Modifier validation: require at least one modifier OR a Function key (F1-F12)
      const hasModifier = e.ctrlKey || e.altKey || e.shiftKey || e.metaKey;
      const isFunctionKey = /^F[1-9]|F1[0-2]$/.test(e.key);

      if (!hasModifier && !isFunctionKey) {
        setConflictWarning(
          "Shortcuts must include at least one modifier (Ctrl, Alt, Shift) or be a Function key (F1-F12).",
        );
        return;
      }

      const newKb: Keybinding = {
        key: e.code,
        alt: e.altKey,
        ctrl: e.ctrlKey,
        shift: e.shiftKey,
        meta: e.metaKey,
      };

      setCapturedKeybinding(newKb);

      // Check conflict with other commands
      const conflictWith = (Object.keys(COMMANDS) as CommandId[]).find(
        (cmdId) => {
          if (cmdId === editingCommandId) return false;
          const existing = getKeybinding(cmdId);
          if (!existing) return false;
          return (
            existing.key === newKb.key &&
            existing.alt === newKb.alt &&
            existing.ctrl === newKb.ctrl &&
            existing.shift === newKb.shift &&
            existing.meta === newKb.meta
          );
        },
      );

      if (conflictWith) {
        setConflictWarning(
          `Conflicts with command "${COMMANDS[conflictWith].label}"!`,
        );
      } else {
        const browserWarning = checkBrowserConflict(newKb);
        setConflictWarning(browserWarning);
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [editingCommandId, getKeybinding]);

  const filteredCommands = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return Object.values(COMMANDS).filter((cmd) => {
      const matchesCategory =
        activeCategory === "All" || cmd.category === activeCategory;
      const currentKb = Object.prototype.hasOwnProperty.call(overrides, cmd.id)
        ? (overrides[cmd.id] ?? null)
        : (cmd.defaultKeybinding ?? null);
      const kbStr = keybindingToString(currentKb).toLowerCase();
      const matchesSearch =
        cmd.label.toLowerCase().includes(query) ||
        cmd.id.toLowerCase().includes(query) ||
        kbStr.includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, overrides, searchQuery]);

  const groupedSections = useMemo(() => {
    if (activeCategory !== "All") {
      return filteredCommands.length > 0
        ? [{ category: activeCategory, commands: filteredCommands }]
        : [];
    }
    const groups: Array<{
      category: string;
      commands: Array<(typeof COMMANDS)[CommandId]>;
    }> = [];
    for (const cat of CATEGORY_ORDER) {
      const cmds = filteredCommands.filter((c) => c.category === cat);
      if (cmds.length > 0) {
        groups.push({ category: cat, commands: cmds });
      }
    }
    return groups;
  }, [activeCategory, filteredCommands]);

  const handleSave = (id: CommandId) => {
    if (capturedKeybinding) {
      setKeybinding(id, capturedKeybinding);
    }
    setEditingCommandId(null);
    setCapturedKeybinding(null);
    setConflictWarning(null);
  };

  const handleCancelEdit = () => {
    setEditingCommandId(null);
    setCapturedKeybinding(null);
    setConflictWarning(null);
  };

  const handleDeleteKeybinding = (id: CommandId) => {
    setKeybinding(id, null);
  };

  const handleStartEdit = (id: CommandId) => {
    setEditingCommandId(id);
    setCapturedKeybinding(getKeybinding(id));
    setConflictWarning(null);
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title="Shortcut Mapper"
      icon={<Keyboard className="w-5 h-5" />}
      containerHeightClass="h-[85vh]"
      footer={
        <>
          <button
            type="button"
            onClick={() => {
              void (async () => {
                const confirmed = await dialog.confirm({
                  title: "Reset All Shortcuts",
                  message:
                    "Are you sure you want to restore all keyboard shortcuts to their default bindings?",
                  confirmText: "Reset All",
                  cancelText: "Cancel",
                  variant: "warning",
                  defaultFocus: "cancel",
                });
                if (confirmed) {
                  resetAll();
                }
              })();
            }}
            className="flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger-text)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Shortcuts</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-xs font-medium text-[var(--text-main)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </>
      }
    >
      {/* Search & Filter Toolbar */}
      <div className="px-5 py-2.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-app)]/50 shrink-0">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Search actions or shortcuts (e.g. Save, Alt+S)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1 text-xs bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-sm text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors"
          />
        </div>

        {/* Categories */}
        <div className="flex items-center gap-1">
          {CATEGORIES.map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-2.5 py-1 text-xs rounded-sm font-medium transition-colors cursor-pointer ${
                activeCategory === cat
                  ? "bg-[var(--accent)]/15 text-[var(--accent)] font-semibold"
                  : "text-[var(--text-muted)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--text-main)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Shortcuts Table */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div className="flex-1 overflow-y-auto px-5 pb-4 bg-[var(--bg-editor)]">
          {groupedSections.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              No matching shortcuts found
            </div>
          ) : (
            groupedSections.map((section, sectionIdx) => (
              <div
                key={section.category}
                className={sectionIdx > 0 ? "pt-3" : ""}
              >
                {activeCategory === "All" && (
                  <div className="sticky top-0 z-10 bg-[var(--bg-editor)] py-2 border-b border-[var(--border-subtle)] text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)] select-none">
                    {section.category}
                  </div>
                )}

                <div className="divide-y divide-[var(--border-subtle)]">
                {section.commands.map((cmd) => {
                  const currentKb = getKeybinding(cmd.id);
                  const isEditing = editingCommandId === cmd.id;
                  const hasDefault = Boolean(cmd.defaultKeybinding);
                  const isModified =
                    JSON.stringify(currentKb) !==
                    JSON.stringify(cmd.defaultKeybinding);
                  const showReset = hasDefault && isModified;

                  return (
                    <div
                      key={cmd.id}
                      className={`py-2 flex flex-col gap-2 transition-colors ${
                        isEditing
                          ? "bg-[var(--bg-tab-active)]/40 -mx-5 px-5 rounded-xs"
                          : ""
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        {/* Command info */}
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            title={cmd.id}
                            className="text-xs font-medium text-[var(--text-main)] truncate"
                          >
                            {cmd.label}
                          </span>
                          {isModified && (
                            <span
                              style={{
                                backgroundColor: "var(--status-info-bg)",
                                color: "var(--status-info-text)",
                              }}
                              className="text-[0.5625rem] px-1.5 py-0.2 rounded-xs font-medium shrink-0"
                            >
                              Modified
                            </span>
                          )}
                        </div>

                        {/* Keybinding display or editing recorder */}
                        <div className="flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0 border-t sm:border-0 border-[var(--border-subtle)]/40 shrink-0">
                          {isEditing ? (
                            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto animate-fade-in">
                              <div className="flex-1 sm:flex-initial px-3 py-1 bg-[var(--bg-surface)] border-2 border-dashed border-[var(--accent)] rounded-sm text-xs font-mono text-[var(--accent)] font-semibold flex items-center gap-1.5 shadow-inner min-w-[120px] justify-center">
                                <Keyboard className="w-3.5 h-3.5 animate-pulse" />
                                {capturedKeybinding
                                  ? keybindingToString(capturedKeybinding)
                                  : "Press key combination..."}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleSave(cmd.id)}
                                disabled={!capturedKeybinding}
                                className="px-2.5 py-1 text-xs rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" /> Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  handleDeleteKeybinding(cmd.id);
                                  handleCancelEdit();
                                }}
                                title="Remove shortcut"
                                style={{
                                  borderColor: "var(--status-danger-border)",
                                  color: "var(--status-danger-text)",
                                }}
                                className="px-2 py-1 text-xs rounded-sm border hover:bg-[var(--status-danger-bg)] transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Clear
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="px-2.5 py-1 text-xs rounded-sm border border-[var(--border-color)] text-[var(--text-muted)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-2">
                              {currentKb ? (
                                <kbd className="px-2 py-0.5 text-xs font-mono text-[var(--text-highlight)] bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xs shadow-2xs font-semibold whitespace-nowrap">
                                  {keybindingToString(currentKb)}
                                </kbd>
                              ) : (
                                <span className="text-[0.6875rem] text-[var(--text-subtle)] italic whitespace-nowrap">
                                  None
                                </span>
                              )}

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(cmd.id)}
                                  className="px-2.5 py-0.5 text-[0.6875rem] rounded-xs border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Change
                                </button>

                                <span className="w-6 h-6 flex items-center justify-center shrink-0">
                                  {currentKb && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteKeybinding(cmd.id)
                                      }
                                      title="Delete shortcut (disable)"
                                      className="p-1 text-[var(--text-subtle)] hover:text-[var(--status-danger-text)] transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </span>

                                <span className="w-6 h-6 flex items-center justify-center shrink-0">
                                  {showReset && (
                                    <button
                                      type="button"
                                      onClick={() => resetKeybinding(cmd.id)}
                                      title="Reset to default"
                                      className="p-1 text-[var(--text-subtle)] hover:text-[var(--status-warning-text)] transition-colors cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Conflict warnings */}
                      {isEditing && conflictWarning && (
                        <InlineBanner
                          variant="warning"
                          compact
                          dismissible={false}
                          message={conflictWarning}
                          className="mt-1"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-5"
          style={{
            background: "linear-gradient(to top, var(--bg-editor), transparent)",
          }}
        />
      </div>
    </ModalWrapper>
  );
};
