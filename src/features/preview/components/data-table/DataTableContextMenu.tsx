import React from "react";
import { ArrowLeft, ArrowRight, Edit2, Trash2 } from "lucide-react";

export interface DataTableContextMenuState {
  x: number;
  y: number;
  type: "row" | "column";
  targetRowIndex?: number;
  targetColumn?: string;
}

interface DataTableContextMenuProps {
  menuRef: React.RefObject<HTMLDivElement | null>;
  contextMenu: DataTableContextMenuState;
  columns: string[];
  onClose: () => void;
  onMoveColumn?: (column: string, direction: "left" | "right") => void;
  onStartRenameColumn?: (column: string) => void;
  onDeleteColumn?: (column: string) => void;
  onDeleteRow?: (rowIndex: number) => void;
}

export const DataTableContextMenu: React.FC<DataTableContextMenuProps> = ({
  menuRef,
  contextMenu,
  columns,
  onClose,
  onMoveColumn,
  onStartRenameColumn,
  onDeleteColumn,
  onDeleteRow,
}) => (
  <div
    ref={menuRef}
    style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
    className="fixed z-50 min-w-[150px] p-1 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] shadow-2xl text-xs backdrop-blur-md animate-in fade-in zoom-in-95 select-none"
  >
    {contextMenu.type === "column" && contextMenu.targetColumn && (
      <>
        {onMoveColumn &&
          (() => {
            const col = contextMenu.targetColumn;
            const colIdx = columns.indexOf(col);
            const canMoveLeft = colIdx > 0;
            const canMoveRight = colIdx >= 0 && colIdx < columns.length - 1;

            return (
              <>
                <button
                  disabled={!canMoveLeft}
                  onClick={() => {
                    onClose();
                    onMoveColumn(col, "left");
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:pointer-events-none text-[var(--text-main)] text-left transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Move Column Left</span>
                </button>

                <button
                  disabled={!canMoveRight}
                  onClick={() => {
                    onClose();
                    onMoveColumn(col, "right");
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:pointer-events-none text-[var(--text-main)] text-left transition-colors"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Move Column Right</span>
                </button>

                <div className="h-[1px] bg-[var(--border-color)] my-1" />
              </>
            );
          })()}

        {onStartRenameColumn && (
          <button
            onClick={() => {
              const col = contextMenu.targetColumn!;
              onClose();
              onStartRenameColumn(col);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-[var(--bg-surface)] text-[var(--text-main)] text-left transition-colors"
          >
            <Edit2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span>Rename Column</span>
          </button>
        )}

        {onDeleteColumn && (
          <button
            onClick={() => {
              const col = contextMenu.targetColumn!;
              onClose();
              onDeleteColumn(col);
            }}
            style={{ color: "var(--status-danger-text)" }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-[var(--status-danger-bg)] text-left transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Column</span>
          </button>
        )}
      </>
    )}

    {contextMenu.type === "row" && contextMenu.targetRowIndex !== undefined && (
      <button
        onClick={() => {
          const idx = contextMenu.targetRowIndex!;
          onClose();
          onDeleteRow?.(idx);
        }}
        style={{ color: "var(--status-danger-text)" }}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-[var(--status-danger-bg)] text-left transition-colors cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Delete Row #{contextMenu.targetRowIndex + 1}</span>
      </button>
    )}
  </div>
);
