import React, { useMemo, useRef, useState } from "react";
import {
  Code2,
  Download,
  FolderPlus,
  Plus,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import { useScriptStore } from "../store/scriptStore";
import { useScriptRunner } from "../hooks/useScriptRunner";
import { useUiStore } from "../../../app/store/uiStore";
import { BUILTIN_TEMPLATES_V2 } from "../data/builtinTemplatesV2";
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
import { dialog } from "../../../shared/dialog/dialogStore";
import { ScriptCard } from "./ScriptCard";
import { ScriptFolderSection } from "./ScriptFolderSection";
import { ScriptEditorView } from "./ScriptEditorView";
import { StdlibReferenceView } from "./StdlibReferenceView";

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
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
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
  const addTemplates = useScriptStore((s) => s.addTemplates);
  const exportBundle = useScriptStore((s) => s.exportBundle);
  const importBundle = useScriptStore((s) => s.importBundle);

  const showScriptNotification = useUiStore((s) => s.showScriptNotification);
  const openScriptRunner = useUiStore((s) => s.openScriptRunner);
  const { runScript } = useScriptRunner();

  const tabOptions = useMemo(
    () => [
      { value: "scripts" as const, label: `My Scripts (${scripts.length})` },
      { value: "templates" as const, label: "Templates" },
      { value: "stdlib" as const, label: "Stdlib API" },
    ],
    [scripts.length],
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

  const templateCategories = useMemo(() => {
    const cats = Array.from(
      new Set(BUILTIN_TEMPLATES_V2.map((entry) => entry.category)),
    );
    return [
      { value: "all", label: "All" },
      ...cats.map((c) => ({ value: c, label: c })),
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
    setDropTargetId(null);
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
    if (!sourceId) return;
    await moveScriptToFolder(sourceId, folderId);
  };

  const handleMoveStep = async (scriptId: string, delta: -1 | 1) => {
    const ids = scripts.map((s) => s.id);
    const idx = ids.indexOf(scriptId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
    [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
    await reorderScripts(ids);
  };

  const renderScriptCard = (sc: UserScript) => {
    const globalIndex = scripts.findIndex((s) => s.id === sc.id);
    return (
      <ScriptCard
        key={sc.id}
        script={sc}
        folders={folders}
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
      maxWidthClass={showEditor ? "max-w-6xl" : "max-w-4xl"}
      containerHeightClass={
        showEditor ? "h-[88vh]" : "h-auto min-h-[26rem] max-h-[85vh]"
      }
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
      <div className="flex-1 min-h-0 flex flex-col p-4 overflow-hidden">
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

              <SegmentedControl
                size="sm"
                options={templateCategories}
                value={templateCategory}
                onChange={setTemplateCategory}
                ariaLabel="Filter templates by category"
              />
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 pr-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {filteredTemplates.map(({ template, category }) => (
                  <div
                    key={template.id}
                    className="flex flex-col gap-2 p-3 rounded-sm bg-[var(--bg-editor)] border border-[var(--border-subtle)] hover:border-[var(--border-color)] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-highlight)] truncate">
                          {template.name}
                        </div>
                        <div className="text-[0.625rem] uppercase tracking-wider text-[var(--text-subtle)]">
                          {category} • {template.target}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await addTemplates(
                            [template],
                            "keep-template-group",
                            { [template.id]: category },
                          );
                          showScriptNotification({
                            variant: "success",
                            message: `Added template "${template.name}" to ${category}.`,
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem] font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add</span>
                      </button>
                    </div>
                    <p className="text-[0.6875rem] text-[var(--text-muted)] leading-snug">
                      {template.description}
                    </p>
                  </div>
                ))}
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
                  {folders
                    .filter(
                      (f) => folderFilter === "all" || folderFilter === f.id,
                    )
                    .map((folder) => {
                      const items = scriptsByFolder.map.get(folder.id) ?? [];
                      if (searchQuery.trim() && items.length === 0) return null;
                      return (
                        <ScriptFolderSection
                          key={folder.id}
                          folder={folder}
                          count={items.length}
                          isCollapsed={Boolean(collapsedFolderIds[folder.id])}
                          onToggle={() => toggleFolderCollapse(folder.id)}
                          onRename={(f) => void handleRenameFolder(f)}
                          onDelete={(f, mode) =>
                            void deleteFolder(f.id, mode)
                          }
                          onDropScript={(e, fid) =>
                            void handleDropOnFolder(e, fid)
                          }
                        >
                          {items.map(renderScriptCard)}
                        </ScriptFolderSection>
                      );
                    })}

                  {scriptsByFolder.ungrouped.length > 0 && (
                    <div className="flex flex-col gap-1.5">
                      {scriptsByFolder.ungrouped.map(renderScriptCard)}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalWrapper>
  );
};
