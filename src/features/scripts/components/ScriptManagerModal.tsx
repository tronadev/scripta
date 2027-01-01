import React, { useMemo, useRef, useState } from "react";
import {
  Code2,
  Download,
  FilePlus2,
  Folder,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { useScriptStore } from "../store/scriptStore";
import { useScriptRunner } from "../hooks/useScriptRunner";
import { useUiStore } from "../../../app/store/uiStore";
import {
  BUILTIN_TEMPLATES_V2,
  TEMPLATE_CATEGORY_EMOJIS,
} from "../data/builtinTemplatesV2";
import {
  formatExportFilename,
  parseImportBundle,
  serializeExportBundle,
  type ImportConflictStrategy,
} from "../services/scriptSchema";
import type { ScriptFolder, UserScript } from "../types/script.types";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { SegmentedControl } from "../../../shared/components/SegmentedControl";
import { SettingSelect } from "../../../shared/components/SettingSelect";
import { EmptyState } from "../../../shared/components/EmptyState";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { SplitButton } from "../../../shared/components/SplitButton";
import { dialog } from "../../../shared/dialog/dialogStore";
import { ScriptCard } from "./ScriptCard";
import { ScriptFolderSection } from "./ScriptFolderSection";
import { ScriptEditorView } from "./ScriptEditorView";
import { StdlibReferenceView } from "./StdlibReferenceView";
import { SampleTestPopover } from "./SampleTestPopover";

export interface ScriptManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRunScript: (script: UserScript) => void;
}

type ManagerTab = "scripts" | "templates" | "stdlib";

function triggerJsonDownload(content: string, filename: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const ScriptManagerModal: React.FC<ScriptManagerModalProps> = ({
  isOpen,
  onClose,
  onRunScript,
}) => {
  const [activeTab, setActiveTab] = useState<ManagerTab>("scripts");
  const [searchQuery, setSearchQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<string>("all");
  const [templateCategory, setTemplateCategory] = useState<string>("all");
  const [editingScript, setEditingScript] = useState<
    UserScript | null | "new"
  >(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [draggedFolderId, setDraggedFolderId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [dropTargetFolderId, setDropTargetFolderId] = useState<string | null>(
    null,
  );
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scripts = useScriptStore((s) => s.scripts);
  const folders = useScriptStore((s) => s.folders);
  const collapsedFolderIds = useScriptStore((s) => s.collapsedFolderIds);
  const toggleFolderCollapse = useScriptStore((s) => s.toggleFolderCollapse);
  const saveScript = useScriptStore((s) => s.saveScript);
  const deleteScript = useScriptStore((s) => s.deleteScript);
  const duplicateScript = useScriptStore((s) => s.duplicateScript);
  const togglePinScript = useScriptStore((s) => s.togglePinScript);
  const moveScriptToFolder = useScriptStore((s) => s.moveScriptToFolder);
  const reorderScripts = useScriptStore((s) => s.reorderScripts);
  const createFolder = useScriptStore((s) => s.createFolder);
  const renameFolder = useScriptStore((s) => s.renameFolder);
  const deleteFolder = useScriptStore((s) => s.deleteFolder);
  const reorderTopLevel = useScriptStore((s) => s.reorderTopLevel);
  const addTemplates = useScriptStore((s) => s.addTemplates);
  const exportBundle = useScriptStore((s) => s.exportBundle);
  const importBundle = useScriptStore((s) => s.importBundle);

  const showScriptNotification = useUiStore((s) => s.showScriptNotification);
  const openScriptRunner = useUiStore((s) => s.openScriptRunner);
  const { runScript } = useScriptRunner();

  const tabOptions = useMemo(
    () => [
      {
        value: "scripts" as const,
        label: "My Scripts",
        badge: (
          <span
            className={`px-1.5 py-0.5 text-[0.625rem] font-semibold leading-none rounded-sm border ${
              activeTab === "scripts"
                ? "bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]"
                : "bg-[var(--bg-editor)] border-[var(--border-color)] text-[var(--text-muted)]"
            }`}
          >
            {scripts.length}
          </span>
        ),
      },
      { value: "templates" as const, label: "Templates" },
      { value: "stdlib" as const, label: "Stdlib API" },
    ],
    [scripts.length, activeTab],
  );

  const folderFilterOptions = useMemo(
    () => [
      { value: "all", label: "All Folders" },
      { value: "ungrouped", label: "Ungrouped" },
      ...folders.map((f) => ({ value: f.id, label: f.name })),
    ],
    [folders],
  );

  const filteredScripts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scripts.filter((s) => {
      if (folderFilter === "ungrouped" && s.folderId !== null) return false;
      if (
        folderFilter !== "all" &&
        folderFilter !== "ungrouped" &&
        s.folderId !== folderFilter
      ) {
        return false;
      }
      if (!q) return true;
      const folderName =
        folders.find((f) => f.id === s.folderId)?.name.toLowerCase() ?? "";
      return (
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        folderName.includes(q)
      );
    });
  }, [scripts, folders, folderFilter, searchQuery]);

  const scriptsByFolder = useMemo(() => {
    const map = new Map<string, UserScript[]>();
    for (const f of folders) map.set(f.id, []);
    const ungrouped: UserScript[] = [];
    for (const sc of filteredScripts) {
      if (sc.folderId && map.has(sc.folderId)) {
        map.get(sc.folderId)!.push(sc);
      } else {
        ungrouped.push(sc);
      }
    }
    return { map, ungrouped };
  }, [folders, filteredScripts]);

  const topLevelEntries = useMemo(() => {
    type TopLevelEntry =
      | { kind: "folder"; id: string; order: number; folder: ScriptFolder }
      | { kind: "script"; id: string; order: number; script: UserScript };

    const entries: TopLevelEntry[] = [];
    const folderIds = new Set(folders.map((f) => f.id));

    for (const folder of folders) {
      if (folderFilter !== "all" && folderFilter !== folder.id) continue;
      const items = scriptsByFolder.map.get(folder.id) ?? [];
      if (searchQuery.trim() && items.length === 0) continue;
      entries.push({
        kind: "folder",
        id: folder.id,
        order: folder.order,
        folder,
      });
    }

    if (folderFilter === "all" || folderFilter === "ungrouped") {
      for (const sc of scriptsByFolder.ungrouped) {
        if (!sc.folderId || !folderIds.has(sc.folderId)) {
          entries.push({
            kind: "script",
            id: sc.id,
            order: sc.order,
            script: sc,
          });
        }
      }
    }

    return entries.sort((a, b) => a.order - b.order);
  }, [folders, folderFilter, scriptsByFolder, searchQuery]);

  const addedCountByName = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of scripts) {
      const key = s.name.trim().toLowerCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [scripts]);

  const templateCategories = useMemo<
    Array<{ value: string; label: string; icon?: React.ReactNode }>
  >(() => {
    const cats = Array.from(
      new Set(BUILTIN_TEMPLATES_V2.map((entry) => entry.category)),
    );
    return [
      { value: "all", label: "All Categories" },
      ...cats.map((c) => ({
        value: c,
        label: c,
        icon: TEMPLATE_CATEGORY_EMOJIS[c] ? (
          <span className="text-xs leading-none" aria-hidden="true">
            {TEMPLATE_CATEGORY_EMOJIS[c]}
          </span>
        ) : undefined,
      })),
    ];
  }, []);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BUILTIN_TEMPLATES_V2.filter((entry) => {
      if (templateCategory !== "all" && entry.category !== templateCategory) {
        return false;
      }
      if (!q) return true;
      return (
        entry.template.name.toLowerCase().includes(q) ||
        entry.template.description.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, templateCategory]);

  if (!isOpen) return null;

  const handleClose = () => {
    setEditingScript(null);
    setDraggedId(null);
    setDraggedFolderId(null);
    setDropTargetId(null);
    setDropTargetFolderId(null);
    setActiveSlotIndex(null);
    onClose();
  };

  // 1-click run for 0-input scripts; modal for scripts with inputs
  const handleRunSmart = async (script: UserScript) => {
    if (script.inputs.length > 0) {
      onRunScript(script);
      return;
    }

    onClose();
    const res = await runScript(script, {});
    if (res.success) {
      showScriptNotification({
        variant: "success",
        message: `Ran "${script.name}" (${res.durationMs}ms)${
          res.mutationMode === "replace-selection"
            ? " — Replaced selection (Ctrl+Z to undo)"
            : res.mutationMode === "replace-tab"
              ? " — Updated tab (Ctrl+Z to undo)"
              : ""
        }`,
      });
    } else {
      openScriptRunner(script, res);
    }
  };

  const handleCreateFolder = async () => {
    const name = await dialog.prompt({
      title: "New Script Folder",
      message: "Enter a name for the new folder:",
      placeholder: "e.g. Text Utilities",
      confirmText: "Create",
      validate: (v) => (!v.trim() ? "Folder name cannot be empty" : null),
    });
    if (name?.trim()) {
      await createFolder(name.trim());
    }
  };

  const handleRenameFolder = async (folder: ScriptFolder) => {
    const next = await dialog.prompt({
      title: "Rename Folder",
      message: `Enter a new name for "${folder.name}":`,
      initialValue: folder.name,
      confirmText: "Save",
      validate: (v) => (!v.trim() ? "Folder name cannot be empty" : null),
    });
    if (next?.trim() && next.trim() !== folder.name) {
      await renameFolder(folder.id, next.trim());
    }
  };

  const handleDeleteFolder = async (folder: ScriptFolder) => {
    const count = scripts.filter((s) => s.folderId === folder.id).length;
    if (count === 0) {
      const confirmed = await dialog.confirm({
        title: "Delete Folder",
        message: `Delete empty folder "${folder.name}"?`,
        confirmText: "Delete",
        variant: "danger",
      });
      if (!confirmed) return;
      await deleteFolder(folder.id, "ungroup");
      return;
    }

    const res = await dialog.confirm({
      title: "Delete Folder",
      message: `Delete folder "${folder.name}"? By default, the ${count} script${count > 1 ? "s" : ""} inside will be moved to Ungrouped.`,
      confirmText: "Delete Folder",
      cancelText: "Cancel",
      variant: "danger",
      checkbox: {
        label: `Also delete all ${count} script${count > 1 ? "s" : ""} inside`,
        defaultChecked: false,
      },
    });
    if (!res.confirmed) return;
    await deleteFolder(folder.id, res.checked ? "delete-scripts" : "ungroup");
  };

  const handleDeleteScript = async (script: UserScript) => {
    const confirmed = await dialog.confirm({
      title: "Delete Script",
      message: `Are you sure you want to delete "${script.name}"?`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (confirmed) {
      await deleteScript(script.id);
    }
  };

  const handleExportAll = () => {
    triggerJsonDownload(exportBundle(), formatExportFilename());
  };

  const handleExportSingle = (script: UserScript) => {
    const slug = script.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerJsonDownload(
      serializeExportBundle([script], folders),
      `scripta_${slug || "script"}.json`,
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const preview = parseImportBundle(text);

      if (preview.networkScripts.length > 0) {
        const names = preview.networkScripts.map((s) => s.name).join(", ");
        const allow = await dialog.confirm({
          title: "Network Permission Warning",
          message: `This file contains ${preview.networkScripts.length} script(s) requesting network access (context.fetch): ${names}.\n\nOnly import scripts from sources you trust. Continue?`,
          confirmText: "Import Anyway",
          variant: "warning",
        });
        if (!allow) return;
      }

      const hasConflicts = preview.scripts.some((s) =>
        scripts.some((existing) => existing.id === s.id),
      );
      let strategy: ImportConflictStrategy = "duplicate";
      if (hasConflicts) {
        const overwrite = await dialog.confirm({
          title: "Duplicate Script IDs Found",
          message:
            "Some scripts in this file already exist in your workspace.\n\nConfirm to overwrite existing scripts, or Cancel to import them as copies.",
          confirmText: "Overwrite Existing",
          variant: "info",
        });
        strategy = overwrite ? "overwrite" : "duplicate";
      }

      const result = await importBundle(text, strategy);
      showScriptNotification({
        variant: "success",
        message: `Imported ${result.importedCount} script${result.importedCount !== 1 ? "s" : ""}${result.isLegacy ? " (migrated from v1)" : ""}.`,
      });
    } catch (err) {
      await dialog.alert({
        title: "Import Failed",
        message: err instanceof Error ? err.message : String(err),
        variant: "danger",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDropOnScript = async (
    e: React.DragEvent,
    targetScript: UserScript,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const sourceId = draggedId || e.dataTransfer.getData("text/plain");
    setDraggedId(null);
    setDropTargetId(null);
    if (!sourceId || sourceId === targetScript.id) return;

    const ids = scripts.map((s) => s.id);
    const fromIdx = ids.indexOf(sourceId);
    const toIdx = ids.indexOf(targetScript.id);
    if (fromIdx < 0 || toIdx < 0) return;

    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, sourceId);
    await reorderScripts(ids, { [sourceId]: targetScript.folderId });
  };

  const handleDropOnFolder = async (e: React.DragEvent, folderId: string) => {
    const sourceId = draggedId || e.dataTransfer.getData("text/plain");
    setDraggedId(null);
    setDropTargetId(null);
    setActiveSlotIndex(null);
    if (!sourceId) return;
    await moveScriptToFolder(sourceId, folderId);
  };

  const getAllTopLevelRefs = (): Array<{
    kind: "folder" | "script";
    id: string;
    order: number;
  }> => {
    const folderIds = new Set(folders.map((f) => f.id));
    const all: Array<{ kind: "folder" | "script"; id: string; order: number }> =
      [
        ...folders.map((f) => ({
          kind: "folder" as const,
          id: f.id,
          order: f.order,
        })),
        ...scripts
          .filter((s) => !s.folderId || !folderIds.has(s.folderId))
          .map((s) => ({
            kind: "script" as const,
            id: s.id,
            order: s.order,
          })),
      ];
    return all.sort((a, b) => a.order - b.order);
  };

  const handleFolderDropReorder = async (
    e: React.DragEvent,
    targetFolderId: string,
  ) => {
    const sourceFolderId =
      draggedFolderId || e.dataTransfer.getData("application/x-scripta-folder");
    setDraggedFolderId(null);
    setDropTargetFolderId(null);
    setActiveSlotIndex(null);
    if (!sourceFolderId || sourceFolderId === targetFolderId) return;

    const ordered = getAllTopLevelRefs().map(({ kind, id }) => ({ kind, id }));
    const fromIdx = ordered.findIndex(
      (entry) => entry.kind === "folder" && entry.id === sourceFolderId,
    );
    const toIdx = ordered.findIndex(
      (entry) => entry.kind === "folder" && entry.id === targetFolderId,
    );
    if (fromIdx < 0 || toIdx < 0) return;

    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    await reorderTopLevel(ordered);
  };

  const handleDropAtTopLevelSlot = async (
    e: React.DragEvent,
    slotIndex: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const isFolder = e.dataTransfer.types.includes(
      "application/x-scripta-folder",
    );
    const sourceId = isFolder
      ? draggedFolderId ||
        e.dataTransfer.getData("application/x-scripta-folder")
      : draggedId || e.dataTransfer.getData("text/plain");

    setDraggedId(null);
    setDraggedFolderId(null);
    setDropTargetId(null);
    setDropTargetFolderId(null);
    setActiveSlotIndex(null);

    if (!sourceId) return;

    const visibleAnchor = topLevelEntries[slotIndex];
    const ordered = getAllTopLevelRefs().map(({ kind, id }) => ({ kind, id }));

    const kind: "folder" | "script" = isFolder ? "folder" : "script";
    const existingIdx = ordered.findIndex(
      (entry) => entry.kind === kind && entry.id === sourceId,
    );
    if (existingIdx >= 0) {
      ordered.splice(existingIdx, 1);
    }

    let insertAt = ordered.length;
    if (visibleAnchor) {
      const anchorIdx = ordered.findIndex(
        (entry) =>
          entry.kind === visibleAnchor.kind && entry.id === visibleAnchor.id,
      );
      if (anchorIdx >= 0) insertAt = anchorIdx;
    }

    ordered.splice(insertAt, 0, { kind, id: sourceId });
    await reorderTopLevel(ordered);
  };

  const handleMoveStep = async (scriptId: string, delta: -1 | 1) => {
    const ids = scripts.map((s) => s.id);
    const idx = ids.indexOf(scriptId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
    [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
    await reorderScripts(ids);
  };

  const renderScriptCard = (sc: UserScript, embedded = false) => {
    const globalIndex = scripts.findIndex((s) => s.id === sc.id);
    return (
      <ScriptCard
        key={sc.id}
        script={sc}
        folders={folders}
        embedded={embedded}
        isDragging={draggedId === sc.id}
        isDropTarget={dropTargetId === sc.id && draggedId !== sc.id}
        canMoveUp={globalIndex > 0}
        canMoveDown={globalIndex < scripts.length - 1}
        onRun={(s) => void handleRunSmart(s)}
        onRunWithLog={(s) => onRunScript(s)}
        onEdit={(s) => setEditingScript(s)}
        onDelete={(s) => void handleDeleteScript(s)}
        onDuplicate={(s) => void duplicateScript(s.id)}
        onTogglePin={(s) => void togglePinScript(s.id)}
        onMoveToFolder={(s, fid) => void moveScriptToFolder(s.id, fid)}
        onExport={handleExportSingle}
        onMoveUp={() => void handleMoveStep(sc.id, -1)}
        onMoveDown={() => void handleMoveStep(sc.id, 1)}
        onDragStart={(e) => {
          setDraggedId(sc.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", sc.id);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDropTargetId(sc.id);
        }}
        onDragLeave={() => {
          setDropTargetId((prev) => (prev === sc.id ? null : prev));
        }}
        onDrop={(e) => void handleDropOnScript(e, sc)}
        onDragEnd={() => {
          setDraggedId(null);
          setDropTargetId(null);
        }}
      />
    );
  };

  const showEditor = editingScript !== null;

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={handleClose}
      maxWidthClass={showEditor ? "max-w-7xl" : "max-w-5xl"}
      containerHeightClass={showEditor ? "h-[90vh]" : "h-[85vh]"}
      icon={<Code2 className="w-4 h-4" />}
      title={
        editingScript
          ? editingScript === "new"
            ? "New Script"
            : `Edit Script: ${editingScript.name}`
          : "Script Manager"
      }
      badge={
        !showEditor ? (
          <SegmentedControl<ManagerTab>
            size="sm"
            options={tabOptions}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Script Manager sections"
          />
        ) : undefined
      }
      headerTrailing={
        !showEditor ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportAll}
              className="inline-flex items-center gap-1 px-2 py-1 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        ) : undefined
      }
    >
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
          showEditor ? "p-0" : "p-2.5"
        }`}
      >
        {editingScript ? (
          <ScriptEditorView
            script={editingScript === "new" ? undefined : editingScript}
            folders={folders}
            onSave={async (draft) => {
              await saveScript(draft);
              setEditingScript(null);
            }}
            onCancel={() => setEditingScript(null)}
          />
        ) : activeTab === "stdlib" ? (
          <StdlibReferenceView />
        ) : activeTab === "templates" ? (
          <div className="flex flex-col h-full min-h-0 gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="relative flex-1 min-w-[12rem] max-w-sm">
                <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search starter templates..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <SettingSelect
                  label=""
                  value={templateCategory}
                  options={templateCategories}
                  onChange={setTemplateCategory}
                  align="right"
                />
                <DropdownMenu
                  align="right"
                  alignGutter={false}
                  trigger={
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-sm bg-[var(--bg-editor)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer whitespace-nowrap"
                      title="Add all templates in a category into a folder"
                    >
                      <FolderPlus className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
                      <span>Add Folder</span>
                    </button>
                  }
                >
                  {templateCategories
                    .filter((cat) => cat.value !== "all")
                    .map((cat) => {
                      const items = BUILTIN_TEMPLATES_V2.filter(
                        (entry) => entry.category === cat.value,
                      );
                      const missing = items.filter(
                        (entry) =>
                          !addedCountByName.has(
                            entry.template.name.trim().toLowerCase(),
                          ),
                      );
                      const allAdded = missing.length === 0;
                      return (
                        <DropdownMenu.Item
                          key={cat.value}
                          label={
                            allAdded
                              ? `${cat.label} (all added)`
                              : `${cat.label} (${items.length - missing.length}/${items.length})`
                          }
                          icon={cat.icon}
                          disabled={allAdded}
                          onSelect={async () => {
                            const folderMap = Object.fromEntries(
                              missing.map((e) => [e.template.id, e.category]),
                            );
                            await addTemplates(
                              missing.map((e) => e.template),
                              "keep-template-group",
                              folderMap,
                            );
                            showScriptNotification({
                              variant: "success",
                              message: `Added ${missing.length} new template${missing.length !== 1 ? "s" : ""} to "${cat.label}".`,
                            });
                          }}
                        />
                      );
                    })}
                  <DropdownMenu.Separator />
                  {(() => {
                    const missingAll = BUILTIN_TEMPLATES_V2.filter(
                      (entry) =>
                        !addedCountByName.has(
                          entry.template.name.trim().toLowerCase(),
                        ),
                    );
                    const allAdded = missingAll.length === 0;
                    return (
                      <DropdownMenu.Item
                        label={
                          allAdded
                            ? "All Categories (all added)"
                            : `All Categories (+${missingAll.length} missing)`
                        }
                        icon={
                          <FolderPlus className="w-3.5 h-3.5 text-[var(--accent)]" />
                        }
                        disabled={allAdded}
                        onSelect={async () => {
                          const folderMap = Object.fromEntries(
                            missingAll.map((e) => [e.template.id, e.category]),
                          );
                          await addTemplates(
                            missingAll.map((e) => e.template),
                            "keep-template-group",
                            folderMap,
                          );
                          showScriptNotification({
                            variant: "success",
                            message: `Added ${missingAll.length} new template${missingAll.length !== 1 ? "s" : ""} into category folders.`,
                          });
                        }}
                      />
                    );
                  })()}
                </DropdownMenu>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 pr-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {filteredTemplates.map(({ template, category, emoji }) => {
                  const addedCount =
                    addedCountByName.get(template.name.trim().toLowerCase()) ??
                    0;
                  const isAdded = addedCount > 0;
                  return (
                  <div
                    key={template.id}
                    className="flex flex-col gap-2 p-3 rounded-sm bg-[var(--bg-editor)] border border-[var(--border-subtle)] hover:border-[var(--border-color)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-highlight)] truncate">
                          <span className="shrink-0 leading-none" aria-hidden="true">
                            {emoji}
                          </span>
                          <span className="truncate">{template.name}</span>
                          {isAdded && (
                            <span
                              className="px-1.5 py-0.5 text-[0.625rem] font-semibold leading-none rounded-sm border shrink-0"
                              style={{
                                backgroundColor: "var(--status-success-bg)",
                                borderColor: "var(--status-success-border)",
                                color: "var(--status-success-text)",
                              }}
                            >
                              {addedCount > 1 ? `Added ×${addedCount}` : "Added"}
                            </span>
                          )}
                        </div>
                        <div className="text-[0.625rem] uppercase tracking-wider text-[var(--text-subtle)]">
                          {TEMPLATE_CATEGORY_EMOJIS[category]}{" "}
                          {category} • {template.target}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {template.sampleTest && (
                          <SampleTestPopover
                            sampleTest={template.sampleTest}
                            scriptName={template.name}
                          />
                        )}
                        <SplitButton
                        variant={isAdded ? "secondary" : "primary"}
                        label={isAdded ? "Add again" : "Add"}
                        icon={<Plus className="w-3 h-3" />}
                        title={
                          isAdded
                            ? `Already in My Scripts — add another copy to "${category}"`
                            : `Add to "${category}"`
                        }
                        menuTitle="Choose destination folder"
                        menuAriaLabel={`Add options for ${template.name}`}
                        onClick={async () => {
                          await addTemplates(
                            [template],
                            "keep-template-group",
                            { [template.id]: category },
                          );
                          showScriptNotification({
                            variant: "success",
                            message: `Added "${template.name}" to ${category}.`,
                          });
                        }}
                      >
                        <DropdownMenu.Item
                          label={`Add to "${category}"`}
                          icon={
                            <Folder className="w-3.5 h-3.5 text-[var(--accent)]" />
                          }
                          onSelect={async () => {
                            await addTemplates(
                              [template],
                              "keep-template-group",
                              { [template.id]: category },
                            );
                            showScriptNotification({
                              variant: "success",
                              message: `Added "${template.name}" to ${category}.`,
                            });
                          }}
                        />
                        <DropdownMenu.Item
                          label="Add as Standalone"
                          icon={<FilePlus2 className="w-3.5 h-3.5" />}
                          onSelect={async () => {
                            await addTemplates([template], null);
                            showScriptNotification({
                              variant: "success",
                              message: `Added "${template.name}" as standalone.`,
                            });
                          }}
                        />
                        {folders.length > 0 && (
                          <>
                            <DropdownMenu.Separator />
                            {folders.map((folder) => (
                              <DropdownMenu.Item
                                key={folder.id}
                                label={folder.name}
                                icon={
                                  <Folder className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
                                }
                                onSelect={async () => {
                                  await addTemplates([template], folder.id);
                                  showScriptNotification({
                                    variant: "success",
                                    message: `Added "${template.name}" to ${folder.name}.`,
                                  });
                                }}
                              />
                            ))}
                          </>
                        )}
                        <DropdownMenu.Separator />
                        <DropdownMenu.Item
                          label="New Custom Folder..."
                          icon={
                            <FolderPlus className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
                          }
                          onSelect={async () => {
                            const customName = await dialog.prompt({
                              title: "Add Template to New Folder",
                              message: `Create a folder for "${template.name}":`,
                              initialValue: category,
                              placeholder: "Folder name...",
                              confirmText: "Create & Add",
                              validate: (v) =>
                                !v.trim()
                                  ? "Folder name cannot be empty"
                                  : null,
                            });
                            if (!customName?.trim()) return;
                            const created = await createFolder(
                              customName.trim(),
                            );
                            await addTemplates([template], created.id);
                            showScriptNotification({
                              variant: "success",
                              message: `Added "${template.name}" to ${created.name}.`,
                            });
                          }}
                        />
                      </SplitButton>
                      </div>
                    </div>
                    <p className="text-[0.6875rem] text-[var(--text-muted)] leading-snug">
                      {template.description}
                    </p>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col h-full min-h-0 gap-3">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 flex-1 min-w-[14rem]">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search scripts or folders..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                {folders.length > 0 && (
                  <div className="hidden sm:block">
                    <SettingSelect
                      label=""
                      value={folderFilter}
                      options={folderFilterOptions}
                      onChange={setFolderFilter}
                      align="left"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCreateFolder()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-sm bg-[var(--bg-editor)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />
                  <span className="hidden sm:inline">New Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("templates")}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-sm bg-[var(--bg-editor)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Templates</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingScript("new")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Script</span>
                </button>
              </div>
            </div>

            {/* Scripts List */}
            <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-3 pr-1">
              {filteredScripts.length === 0 && folders.length === 0 ? (
                <EmptyState
                  icon={<Code2 className="w-8 h-8 stroke-[1.25]" />}
                  title="No scripts match"
                  description="Create a new script or add one of the built-in templates."
                  actions={
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("templates")}
                        className="px-3 py-1.5 text-xs rounded-sm border border-[var(--border-color)] bg-[var(--bg-editor)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] cursor-pointer"
                      >
                        Browse Templates
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingScript("new")}
                        className="px-3 py-1.5 text-xs font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] cursor-pointer"
                      >
                        New Script
                      </button>
                    </div>
                  }
                />
              ) : (
                <>
                  {topLevelEntries.map((entry, idx) => {
                    const isDraggingAny = Boolean(draggedId || draggedFolderId);
                    const dropSlot = (slotIdx: number) => (
                      <div
                        onDragOver={(e) => {
                          if (!isDraggingAny) return;
                          e.preventDefault();
                          e.stopPropagation();
                          setActiveSlotIndex(slotIdx);
                        }}
                        onDragLeave={() => {
                          setActiveSlotIndex((prev) =>
                            prev === slotIdx ? null : prev,
                          );
                        }}
                        onDrop={(e) => void handleDropAtTopLevelSlot(e, slotIdx)}
                        className={`transition-all rounded-full ${
                          isDraggingAny ? "h-2.5 my-0.5 flex items-center" : "h-0"
                        }`}
                      >
                        {activeSlotIndex === slotIdx && (
                          <div className="w-full h-0.5 rounded-full bg-[var(--accent)]" />
                        )}
                      </div>
                    );

                    return (
                      <React.Fragment key={`${entry.kind}-${entry.id}`}>
                        {dropSlot(idx)}
                        {entry.kind === "folder" ? (
                          <ScriptFolderSection
                            folder={entry.folder}
                            count={
                              (scriptsByFolder.map.get(entry.folder.id) ?? [])
                                .length
                            }
                            isCollapsed={Boolean(
                              collapsedFolderIds[entry.folder.id],
                            )}
                            isDragging={draggedFolderId === entry.folder.id}
                            isDropTarget={
                              dropTargetFolderId === entry.folder.id &&
                              draggedFolderId !== entry.folder.id
                            }
                            onToggle={() =>
                              toggleFolderCollapse(entry.folder.id)
                            }
                            onRename={(f) => void handleRenameFolder(f)}
                            onDelete={(f) => void handleDeleteFolder(f)}
                            onDropScript={(e, fid) =>
                              void handleDropOnFolder(e, fid)
                            }
                            onFolderDragStart={(e, fid) => {
                              setDraggedFolderId(fid);
                              e.dataTransfer.effectAllowed = "move";
                              e.dataTransfer.setData(
                                "application/x-scripta-folder",
                                fid,
                              );
                            }}
                            onFolderDragOver={(_, fid) =>
                              setDropTargetFolderId(fid)
                            }
                            onFolderDragLeave={() =>
                              setDropTargetFolderId((prev) =>
                                prev === entry.folder.id ? null : prev,
                              )
                            }
                            onFolderDrop={(e, fid) =>
                              void handleFolderDropReorder(e, fid)
                            }
                            onFolderDragEnd={() => {
                              setDraggedFolderId(null);
                              setDropTargetFolderId(null);
                              setActiveSlotIndex(null);
                            }}
                          >
                            {(
                              scriptsByFolder.map.get(entry.folder.id) ?? []
                            ).map((sc) => renderScriptCard(sc, true))}
                          </ScriptFolderSection>
                        ) : (
                          renderScriptCard(entry.script, false)
                        )}
                        {idx === topLevelEntries.length - 1 &&
                          dropSlot(topLevelEntries.length)}
                      </React.Fragment>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalWrapper>
  );
};
