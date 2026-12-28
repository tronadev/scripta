import React, { useState } from "react";
import {
  ChevronRight,
  Folder,
  FolderOpen,
  GripVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import type { ScriptFolder } from "../types/script.types";

export interface ScriptFolderSectionProps {
  folder: ScriptFolder;
  count: number;
  isCollapsed: boolean;
  isDragging?: boolean;
  isDropTarget?: boolean;
  onToggle: () => void;
  onRename: (folder: ScriptFolder) => void;
  onDelete: (folder: ScriptFolder, mode: "ungroup" | "delete-scripts") => void;
  onDropScript?: (e: React.DragEvent, folderId: string) => void;
  onFolderDragStart?: (e: React.DragEvent, folderId: string) => void;
  onFolderDragOver?: (e: React.DragEvent, folderId: string) => void;
  onFolderDragLeave?: () => void;
  onFolderDrop?: (e: React.DragEvent, folderId: string) => void;
  onFolderDragEnd?: () => void;
  children: React.ReactNode;
}

export const ScriptFolderSection: React.FC<ScriptFolderSectionProps> = ({
  folder,
  count,
  isCollapsed,
  isDragging = false,
  isDropTarget = false,
  onToggle,
  onRename,
  onDelete,
  onDropScript,
  onFolderDragStart,
  onFolderDragOver,
  onFolderDragLeave,
  onFolderDrop,
  onFolderDragEnd,
  children,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <section
      onDragOver={(e) => {
        if (!onDropScript) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        if (onFolderDrop && e.dataTransfer.types.includes("application/x-scripta-folder")) {
          e.preventDefault();
          e.stopPropagation();
          setIsDragOver(false);
          onFolderDrop(e, folder.id);
          return;
        }
        if (!onDropScript) return;
        e.preventDefault();
        setIsDragOver(false);
        onDropScript(e, folder.id);
      }}
      className={`flex flex-col rounded-md border overflow-hidden transition-colors bg-[var(--bg-editor)] ${
        isDragging ? "opacity-40" : "opacity-100"
      } ${
        isDropTarget || isDragOver
          ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
          : "border-[var(--border-color)]"
      }`}
    >
      <div
        draggable={Boolean(onFolderDragStart)}
        onDragStart={(e) => {
          onFolderDragStart?.(e, folder.id);
        }}
        onDragOver={(e) => {
          if (onFolderDragOver && e.dataTransfer.types.includes("application/x-scripta-folder")) {
            e.preventDefault();
            e.stopPropagation();
            onFolderDragOver(e, folder.id);
          }
        }}
        onDragLeave={() => onFolderDragLeave?.()}
        onDragEnd={() => onFolderDragEnd?.()}
        className={`flex items-center justify-between gap-2 px-3 py-1.5 bg-[var(--bg-toolbar)] select-none ${
          isCollapsed ? "" : "border-b border-[var(--border-subtle)]"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {onFolderDragStart && (
            <span
              title="Drag to reorder folder"
              className="text-[var(--text-subtle)] hover:text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </span>
          )}
          <button
            type="button"
            onClick={onToggle}
            className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer group"
          >
            <ChevronRight
              className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 shrink-0 ${
                isCollapsed ? "rotate-0" : "rotate-90"
              }`}
            />
            {isCollapsed ? (
              <Folder className="w-3.5 h-3.5 text-[var(--accent-yellow)] shrink-0" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 text-[var(--accent-yellow)] shrink-0" />
            )}
            <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-[var(--text-muted)] group-hover:text-[var(--text-main)] truncate">
              {folder.name}
            </span>
            <span className="text-[0.625rem] text-[var(--text-subtle)] shrink-0">
              ({count})
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {confirmingDelete ? (
            <div className="flex items-center gap-1 text-[0.6875rem]">
              {count > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    onDelete(folder, "ungroup");
                  }}
                  className="px-2 py-0.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] cursor-pointer"
                >
                  Keep scripts
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setConfirmingDelete(false);
                  onDelete(folder, "delete-scripts");
                }}
                className="px-2 py-0.5 rounded-sm border cursor-pointer"
                style={{
                  backgroundColor: "var(--status-danger-bg)",
                  borderColor: "var(--status-danger-border)",
                  color: "var(--status-danger-text)",
                }}
              >
                {count > 0 ? "Delete all" : "Delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="px-1.5 py-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRename(folder)}
                title="Rename folder"
                aria-label={`Rename folder ${folder.name}`}
                className="p-1 rounded-sm text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                title="Delete folder"
                aria-label={`Delete folder ${folder.name}`}
                className="p-1 rounded-sm text-[var(--text-muted)] hover:text-[var(--status-danger-text)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
          {count > 0 ? (
            children
          ) : (
            <div className="px-3 py-3 text-[0.6875rem] text-[var(--text-subtle)] text-center">
              Empty folder — drag a script here or move via menu.
            </div>
          )}
        </div>
      )}
    </section>
  );
};
