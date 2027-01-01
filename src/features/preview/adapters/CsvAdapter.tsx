import React, { useMemo, useEffect, useCallback } from "react";
import { Table as TableIcon } from "lucide-react";
import type { PreviewAdapterProps } from "./types";
import { parseCsv, tableToCsv } from "../services/csvParser";
import {
  deleteCsvColumn,
  deleteCsvRow,
  getDelimiterLabel,
  moveCsvColumn,
  renameCsvColumn,
  updateCsvCell,
} from "../services/csvTableOps";
import { DataTable } from "../components/DataTable";
import { DataTableHeaderActions } from "../components/DataTableHeaderActions";
import { useEditorStore } from "../../tabs/store";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { useTablePreviewSettings } from "../hooks/useTablePreviewSettings";
import { EmptyState } from "../../../shared/components/EmptyState";

export const CsvAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const updateTabContent = useEditorStore((s) => s.updateTabContent);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);
  const { csvSemanticHighlight, defaultRowNumbers, defaultPageSize } =
    useTablePreviewSettings();
  const session = usePreviewSessionStore((s) => s.sessions[tab.id]);
  const searchQuery = session?.filterQuery ?? "";
  const sortState = session?.sortState;
  const showRowNumbers = session?.showRowNumbers ?? defaultRowNumbers;
  const setSearchQuery = useCallback(
    (q: string) => updateSession(tab.id, { filterQuery: q, currentPage: 1 }),
    [tab.id, updateSession],
  );

  const rawContent = tab.content || "";
  const parsed = useMemo(() => parseCsv(rawContent), [rawContent]);
  const delimiterName = useMemo(
    () => getDelimiterLabel(parsed.delimiter),
    [parsed.delimiter],
  );

  const commitCsvData = useCallback(
    (columns: string[], rows: Record<string, string>[]) => {
      updateTabContent(tab.id, tableToCsv(columns, rows, parsed.delimiter));
    },
    [parsed.delimiter, tab.id, updateTabContent],
  );

  const handleUpdateCell = useCallback(
    (rowIndex: number, column: string, newValue: string) => {
      commitCsvData(
        parsed.columns,
        updateCsvCell(parsed.rows, rowIndex, column, newValue),
      );
    },
    [parsed.columns, parsed.rows, commitCsvData],
  );

  const handleRenameColumn = useCallback(
    (oldColumn: string, newColumn: string) => {
      const next = renameCsvColumn(
        parsed.columns,
        parsed.rows,
        oldColumn,
        newColumn,
      );
      if (next.columns !== parsed.columns) {
        commitCsvData(next.columns, next.rows);
      }
    },
    [parsed.columns, parsed.rows, commitCsvData],
  );

  const handleDeleteRow = useCallback(
    (rowIndex: number) => {
      commitCsvData(parsed.columns, deleteCsvRow(parsed.rows, rowIndex));
    },
    [parsed.columns, parsed.rows, commitCsvData],
  );

  const handleDeleteColumn = useCallback(
    (column: string) => {
      const next = deleteCsvColumn(parsed.columns, parsed.rows, column);
      commitCsvData(next.columns, next.rows);
    },
    [parsed.columns, parsed.rows, commitCsvData],
  );

  const handleMoveColumn = useCallback(
    (column: string, direction: "left" | "right") => {
      const nextColumns = moveCsvColumn(parsed.columns, column, direction);
      if (nextColumns !== parsed.columns) {
        commitCsvData(nextColumns, parsed.rows);
      }
    },
    [parsed.columns, parsed.rows, commitCsvData],
  );

  useEffect(() => {
    if (!rawContent.trim() || parsed.columns.length === 0) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <DataTableHeaderActions
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        columns={parsed.columns}
        rows={parsed.rows}
        fileName={tab.name.replace(/\.[^/.]+$/, "")}
        delimiter={parsed.delimiter}
        rightSlot={
          <span className="px-1.5 py-0.5 rounded text-[0.625rem] font-semibold bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] text-[var(--accent)] tracking-tight">
            {delimiterName}
          </span>
        }
      />,
    );

    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    rawContent,
    parsed,
    delimiterName,
    searchQuery,
    setSearchQuery,
    tab.name,
  ]);

  // Register full-dataset print handler (bypasses pagination & lazy-loads print builder)
  useEffect(() => {
    if (!setPrintHandler) return;
    if (!rawContent.trim() || parsed.columns.length === 0) {
      setPrintHandler(null);
      return;
    }

    setPrintHandler(async () => {
      const { printTabularData } = await import("../services/tablePrintService");
      await printTabularData({
        title: tab.name,
        subtitle: delimiterName,
        columns: parsed.columns,
        rows: parsed.rows,
        searchQuery,
        sortState,
        showRowNumbers,
        inferCellTypes: csvSemanticHighlight,
      });
    });

    return () => setPrintHandler(null);
  }, [
    setPrintHandler,
    rawContent,
    parsed.columns,
    parsed.rows,
    tab.name,
    delimiterName,
    searchQuery,
    sortState,
    showRowNumbers,
    csvSemanticHighlight,
  ]);

  if (!rawContent.trim() || parsed.columns.length === 0) {
    return (
      <EmptyState
        icon={<TableIcon className="w-10 h-10 stroke-[1.25]" />}
        title="Empty CSV / TSV Document"
        description="Enter tabular data or paste CSV records in the editor to see the live table preview."
      />
    );
  }

  return (
    <div className="h-full w-full overflow-hidden">
      <DataTable
        tabId={tab.id}
        columns={parsed.columns}
        rows={parsed.rows}
        searchQuery={searchQuery}
        inferCellTypes={csvSemanticHighlight}
        defaultPageSize={defaultPageSize}
        defaultShowRowNumbers={defaultRowNumbers}
        onUpdateCell={handleUpdateCell}
        onRenameColumn={handleRenameColumn}
        onDeleteRow={handleDeleteRow}
        onDeleteColumn={handleDeleteColumn}
        onMoveColumn={handleMoveColumn}
        isReadOnly={Boolean(tab.isLocked)}
      />
    </div>
  );
};
