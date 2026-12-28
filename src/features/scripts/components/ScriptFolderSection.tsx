import React, { useState } from "react";
import {
  ChevronRight,
  Folder,
  FolderOpen,
  Pencil,
  Trash2,
} from "lucide-react";
import type { ScriptFolder } from "../types/script.types";

export interface ScriptFolderSectionProps {
  folder: ScriptFolder;
  count: number;
  isCollapsed: boolean;
  onToggle: () => void;
  onRename: (folder: ScriptFolder) => void;
  onDelete: (folder: ScriptFolder, mode: "ungroup" | "delete-scripts") => void;
  onDropScript?: (e: React.DragEvent, folderId: string) => void;
  children: React.ReactNode;
}

export const ScriptFolderSection: React.FC<ScriptFolderSectionProps> = ({
  folder,
  count,
  isCollapsed,
  onToggle,
  onRename,
  onDelete,
  onDropScript,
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
        if (!onDropScript) return;
        e.preventDefault();
        setIsDragOver(false);
        onDropScript(e, folder.id);
      }}
      className={`flex flex-col gap-1.5 rounded-sm transition-colors ${
        isDragOver
          ? "ring-1 ring-[var(--accent)] bg-[var(--accent)]/5 p-1 -m-1"
          : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--border-subtle)] select-none">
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
        <div className="flex flex-col gap-1.5">
          {count > 0 ? (
            children
          ) : (
            <div className="px-3 py-2 rounded-sm border border-dashed border-[var(--border-subtle)] text-[0.6875rem] text-[var(--text-subtle)] text-center">
              Empty folder — drag a script here or move via menu.
            </div>
          )}
        </div>
      )}
    </section>
  );
};
