import React from "react";
import { ArrowLeft, ArrowRight, Edit2, Trash2 } from "lucide-react";
import { ContextMenu } from "../../../../shared/components/ContextMenu";

export interface DataTableContextMenuState {
  x: number;
  y: number;
  type: "row" | "column";
  targetRowIndex?: number;
  targetColumn?: string;
}

interface DataTableContextMenuProps {
  contextMenu: DataTableContextMenuState;
  columns: string[];
  onClose: () => void;
  onMoveColumn?: (column: string, direction: "left" | "right") => void;
  onStartRenameColumn?: (column: string) => void;
  onDeleteColumn?: (column: string) => void;
  onDeleteRow?: (rowIndex: number) => void;
}

export const DataTableContextMenu: React.FC<DataTableContextMenuProps> = ({
  contextMenu,
  columns,
  onClose,
  onMoveColumn,
  onStartRenameColumn,
  onDeleteColumn,
  onDeleteRow,
}) => {
  const mobileTitle =
    contextMenu.type === "column" && contextMenu.targetColumn
      ? `Column: ${contextMenu.targetColumn}`
      : contextMenu.type === "row" && contextMenu.targetRowIndex !== undefined
        ? `Row #${contextMenu.targetRowIndex + 1}`
        : undefined;

  const col = contextMenu.targetColumn;
  const colIdx = col ? columns.indexOf(col) : -1;
  const canMoveLeft = colIdx > 0;
  const canMoveRight = colIdx >= 0 && colIdx < columns.length - 1;

  return (
    <ContextMenu
      x={contextMenu.x}
      y={contextMenu.y}
      onClose={onClose}
      mobileTitle={mobileTitle}
    >
      {contextMenu.type === "column" && col && (
        <>
          {onMoveColumn && (
            <>
              <ContextMenu.Item
                label="Move Column Left"
                icon={<ArrowLeft className="w-3.5 h-3.5 text-[var(--accent)]" />}
                disabled={!canMoveLeft}
                onSelect={() => onMoveColumn(col, "left")}
              />
              <ContextMenu.Item
                label="Move Column Right"
                icon={
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)]" />
                }
                disabled={!canMoveRight}
                onSelect={() => onMoveColumn(col, "right")}
              />
              <ContextMenu.Separator />
            </>
          )}

          {onStartRenameColumn && (
            <ContextMenu.Item
              label="Rename Column"
              icon={
                <Edit2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              }
              onSelect={() => onStartRenameColumn(col)}
            />
          )}

          {onDeleteColumn && (
            <ContextMenu.Item
              label="Delete Column"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              danger
              onSelect={() => onDeleteColumn(col)}
            />
          )}
        </>
      )}

      {contextMenu.type === "row" && contextMenu.targetRowIndex !== undefined && (
        <ContextMenu.Item
          label={`Delete Row #${contextMenu.targetRowIndex + 1}`}
          icon={<Trash2 className="w-3.5 h-3.5" />}
          danger
          onSelect={() => onDeleteRow?.(contextMenu.targetRowIndex!)}
        />
      )}
    </ContextMenu>
  );
};
