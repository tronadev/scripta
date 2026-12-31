import React from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FolderInput,
  Globe,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Play,
  Star,
  Terminal,
  Trash2,
} from "lucide-react";
import type { ScriptFolder, UserScript } from "../types/script.types";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { SampleTestPopover } from "./SampleTestPopover";

export interface ScriptCardProps {
  script: UserScript;
  folders: ScriptFolder[];
  /** When true, renders as a flat list row inside a folder container (no outer card border). */
  embedded?: boolean;
  isDragging?: boolean;
  isDropTarget?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onRun: (script: UserScript) => void;
  onRunWithLog: (script: UserScript) => void;
  onEdit: (script: UserScript) => void;
  onDelete: (script: UserScript) => void;
  onDuplicate: (script: UserScript) => void;
  onTogglePin: (script: UserScript) => void;
  onMoveToFolder: (script: UserScript, folderId: string | null) => void;
  onExport: (script: UserScript) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}

const TARGET_LABELS: Record<UserScript["target"], string> = {
  tab: "Tab",
  selection: "Selection",
  none: "No target",
};

export const ScriptCard: React.FC<ScriptCardProps> = ({
  script,
  folders,
  embedded = false,
  isDragging = false,
  isDropTarget = false,
  canMoveUp = false,
  canMoveDown = false,
  onRun,
  onRunWithLog,
  onEdit,
  onDelete,
  onDuplicate,
  onTogglePin,
  onMoveToFolder,
  onExport,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}) => {
  const isZeroInput = script.inputs.length === 0;
  const hasNetwork = Boolean(script.permissions?.network);

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`relative flex flex-col gap-0.5 px-3.5 py-1.5 transition-colors ${
        embedded
          ? isDropTarget
            ? "bg-[var(--accent)]/10 ring-1 ring-inset ring-[var(--accent)]"
            : "bg-[var(--bg-editor)] hover:bg-[var(--bg-tab-hover)]/45 pl-4"
          : `rounded-md border bg-[var(--bg-editor)] ${
              isDropTarget
                ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                : "border-[var(--border-color)] hover:border-[var(--text-subtle)]"
            }`
      } ${isDragging ? "opacity-40" : "opacity-100"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            title="Drag to reorder"
            className="text-[var(--text-subtle)] hover:text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </span>

          <button
            type="button"
            onClick={() => onTogglePin(script)}
            title={script.pinned ? "Unpin from top" : "Pin to top of Scripts menu"}
            aria-label={script.pinned ? `Unpin ${script.name}` : `Pin ${script.name}`}
            className={`p-0.5 rounded-sm transition-colors cursor-pointer shrink-0 ${
              script.pinned
                ? "text-[var(--accent-yellow)]"
                : "text-[var(--text-subtle)] hover:text-[var(--text-main)]"
            }`}
          >
            <Star
              className="w-3.5 h-3.5"
              fill={script.pinned ? "currentColor" : "none"}
            />
          </button>

          <span className="text-xs font-semibold text-[var(--text-highlight)] truncate">
            {script.name}
          </span>

          {script.version && (
            <span className="text-[0.625rem] text-[var(--text-subtle)] shrink-0 hidden sm:inline">
              v{script.version}
            </span>
          )}

          <span className="text-[0.625rem] px-1.5 py-px rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] shrink-0 hidden sm:inline">
            {TARGET_LABELS[script.target]}
          </span>

          {script.inputs.length > 0 && (
            <span className="text-[0.625rem] px-1.5 py-px rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] shrink-0 hidden sm:inline">
              {script.inputs.length} input{script.inputs.length > 1 ? "s" : ""}
            </span>
          )}

          {hasNetwork && (
            <span
              className="inline-flex items-center gap-0.5 text-[0.625rem] px-1.5 py-px rounded-sm border shrink-0"
              style={{
                backgroundColor: "var(--status-warning-bg)",
                borderColor: "var(--status-warning-border)",
                color: "var(--status-warning-text)",
              }}
              title="This script has opted in to network access (context.fetch)."
            >
              <Globe className="w-2.5 h-2.5" />
              <span>Network</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {script.sampleTest && (
            <SampleTestPopover
              sampleTest={script.sampleTest}
              scriptName={script.name}
            />
          )}
          <button
            type="button"
            onClick={() => onRun(script)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[0.6875rem] font-semibold rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 transition-all cursor-pointer"
            title={isZeroInput ? "Run immediately (1-click)" : "Configure inputs and run"}
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(script)}
            className="inline-flex items-center gap-1 px-2 py-1 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span className="hidden sm:inline">Edit</span>
          </button>

          <DropdownMenu
            align="right"
            alignGutter={false}
            mobilePresentation="sheet"
            mobileTitle={script.name}
            trigger={
              <button
                type="button"
                aria-label={`More actions for ${script.name}`}
                className="p-1 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            }
          >
            <DropdownMenu.Item
              label="Run with Log..."
              icon={<Terminal className="w-3.5 h-3.5" />}
              onSelect={() => onRunWithLog(script)}
            />
            <DropdownMenu.Item
              label="Duplicate"
              icon={<Copy className="w-3.5 h-3.5" />}
              onSelect={() => onDuplicate(script)}
            />
            <DropdownMenu.Sub
              label="Move to Folder"
              icon={<FolderInput className="w-3.5 h-3.5" />}
            >
              <DropdownMenu.Item
                label="No Folder (Ungrouped)"
                onSelect={() => onMoveToFolder(script, null)}
                disabled={script.folderId === null}
              />
              {folders.length > 0 && <DropdownMenu.Separator />}
              {folders.map((folder) => (
                <DropdownMenu.Item
                  key={folder.id}
                  label={folder.name}
                  onSelect={() => onMoveToFolder(script, folder.id)}
                  disabled={script.folderId === folder.id}
                />
              ))}
            </DropdownMenu.Sub>
            {(canMoveUp || canMoveDown) && (
              <>
                <DropdownMenu.Separator />
                {canMoveUp && onMoveUp && (
                  <DropdownMenu.Item
                    label="Move Up"
                    icon={<ArrowUp className="w-3.5 h-3.5" />}
                    onSelect={onMoveUp}
                  />
                )}
                {canMoveDown && onMoveDown && (
                  <DropdownMenu.Item
                    label="Move Down"
                    icon={<ArrowDown className="w-3.5 h-3.5" />}
                    onSelect={onMoveDown}
                  />
                )}
              </>
            )}
            <DropdownMenu.Item
              label="Export JSON"
              icon={<Download className="w-3.5 h-3.5" />}
              onSelect={() => onExport(script)}
            />
            <DropdownMenu.Separator />
            <DropdownMenu.Item
              label="Delete"
              icon={<Trash2 className="w-3.5 h-3.5 text-[var(--status-danger-text)]" />}
              onSelect={() => onDelete(script)}
              className="text-[var(--status-danger-text)]"
            />
          </DropdownMenu>
        </div>
      </div>

      {script.description && (
        <p className="text-[0.6875rem] text-[var(--text-muted)] truncate pl-5.5">
          {script.description}
        </p>
      )}
    </div>
  );
};
