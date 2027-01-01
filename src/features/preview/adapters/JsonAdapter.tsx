import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Braces } from "lucide-react";
import type { PreviewAdapterProps } from "./types";
import type { JsonTheme } from "../../../core/types/file.types";
import { resolveJsonThemeColors } from "../../../core/constants/jsonThemes";
import { EmptyState } from "../../../shared/components/EmptyState";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useOptionalEditorView } from "../../editor/context/useEditorView";
import { findLineForJsonPath } from "../../editor/services/jsonPathUtils";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { useTablePreviewSettings } from "../hooks/useTablePreviewSettings";
import { useSystemPrefersDark } from "../hooks/useSystemPrefersDark";
import { analyzeJsonForTables } from "../services/jsonTableUtils";
import {
  computeJsonStats,
  deleteJsonTableColumn,
  deleteJsonTableRow,
  formatJsonContent,
  minifyJsonContent,
  moveJsonTableColumn,
  renameJsonTableColumn,
  sortJsonContentKeys,
  sortJsonObjectKeys,
  stringifyJson,
  updateJsonTableCell,
} from "../services/jsonTableOps";
import { DataTable } from "../components/DataTable";
import { JsonPreviewActions } from "../components/JsonPreviewActions";
import {
  JsonTreeView,
  type ExpandSignal,
} from "../components/JsonTreeView";

export const JsonAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const themeMode = useSettingsStore((s) => s.settings.theme);
  const jsonTheme = useSettingsStore((s) => s.settings.jsonTheme ?? "default");
  const jsonIndent = useSettingsStore((s) => s.settings.jsonIndent ?? 2);
  const defaultExpandDepth = useSettingsStore(
    (s) => s.settings.jsonDefaultExpandDepth ?? 2,
  );
  const defaultViewPref = useSettingsStore(
    (s) => s.settings.jsonDefaultView ?? "tree",
  );
  const showArrayIndices = useSettingsStore(
    (s) => s.settings.jsonShowArrayIndices ?? true,
  );
  const showItemCounts = useSettingsStore(
    (s) => s.settings.jsonShowItemCounts ?? true,
  );
  const smartTypeCast = useSettingsStore(
    (s) => s.settings.jsonSmartTypeCast ?? true,
  );
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const systemPrefersDark = useSystemPrefersDark();
  const isDarkMode =
    themeMode === "dark" || (themeMode === "system" && systemPrefersDark);
  const themeColors = useMemo(
    () => resolveJsonThemeColors(jsonTheme, isDarkMode),
    [jsonTheme, isDarkMode],
  );

  const { defaultRowNumbers, defaultPageSize } = useTablePreviewSettings();
  const updateTabContent = useEditorStore((s) => s.updateTabContent);
  const optionalEditor = useOptionalEditorView();

  // Per-tab session persistence across tab switches
  const session = usePreviewSessionStore((s) => s.sessions[tab.id]);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);

  const sortKeysView = session?.jsonSortKeysView ?? false;
  const tableSearchQuery = session?.filterQuery ?? "";
  const treeSearchQuery = session?.jsonTreeFilterQuery ?? "";

  const [expandSignal, setExpandSignal] = useState<ExpandSignal>({
    version: 0,
    mode: null,
  });

  const rawContent = tab.content || "";
  const isReadOnly = Boolean(tab.isLocked);

  // Parse JSON
  const { data, error, hasValue } = useMemo(() => {
    if (!rawContent.trim()) {
      return { data: null, error: null, hasValue: false };
    }
    try {
      const parsed: unknown = JSON.parse(rawContent);
      return { data: parsed, error: null, hasValue: true };
    } catch (err: unknown) {
      return {
        data: null,
        error: err instanceof Error ? err.message : String(err),
        hasValue: false,
      };
    }
  }, [rawContent]);

  const tableAnalysis = useMemo(() => analyzeJsonForTables(data), [data]);

  const displayTreeData = useMemo(
    () => (sortKeysView && hasValue ? sortJsonObjectKeys(data, "asc") : data),
    [data, hasValue, sortKeysView],
  );

  const stats = useMemo(
    () => (error || !hasValue ? null : computeJsonStats(data, rawContent)),
    [data, error, hasValue, rawContent],
  );

  // Effective view mode respects per-tab session first, then global defaultView preference
  const requestedViewMode =
    session?.jsonViewMode ??
    (defaultViewPref === "auto-table" && tableAnalysis.isTableCompatible
      ? "table"
      : "tree");
  const effectiveViewMode: "tree" | "table" =
    requestedViewMode === "table" && tableAnalysis.isTableCompatible
      ? "table"
      : "tree";

  const selectedTableId = session?.jsonSelectedTableId;
  const activeCandidateIndex = useMemo(() => {
    if (selectedTableId) {
      const idx = tableAnalysis.candidates.findIndex(
        (c) => c.id === selectedTableId,
      );
      if (idx >= 0) return idx;
    }
    return tableAnalysis.defaultCandidateIndex;
  }, [selectedTableId, tableAnalysis]);

  const currentCandidate =
    tableAnalysis.candidates[activeCandidateIndex] ??
    tableAnalysis.candidates[0];

  const handleChangeViewMode = useCallback(
    (mode: "tree" | "table") => {
      updateSession(tab.id, { jsonViewMode: mode });
    },
    [tab.id, updateSession],
  );

  const handleSelectCandidate = useCallback(
    (index: number) => {
      const chosen = tableAnalysis.candidates[index];
      if (!chosen) return;
      updateSession(tab.id, {
        jsonSelectedTableId: chosen.id,
        currentPage: 1,
      });
    },
    [tab.id, tableAnalysis.candidates, updateSession],
  );

  const handleSearchChange = useCallback(
    (q: string) => {
      if (effectiveViewMode === "table") {
        updateSession(tab.id, { filterQuery: q, currentPage: 1 });
      } else {
        updateSession(tab.id, { jsonTreeFilterQuery: q });
      }
    },
    [effectiveViewMode, tab.id, updateSession],
  );

  const handleExpandAll = useCallback(() => {
    setExpandSignal((prev) => ({ version: prev.version + 1, mode: true }));
  }, []);

  const handleCollapseAll = useCallback(() => {
    setExpandSignal((prev) => ({ version: prev.version + 1, mode: false }));
  }, []);

  const handleCopyPretty = useCallback(async () => {
    if (!hasValue) return false;
    try {
      await navigator.clipboard.writeText(stringifyJson(data, jsonIndent));
      return true;
    } catch {
      return false;
    }
  }, [data, hasValue, jsonIndent]);

  const handleCopyMinified = useCallback(async () => {
    if (!hasValue) return false;
    try {
      await navigator.clipboard.writeText(JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }, [data, hasValue]);

  const handleChangeTheme = useCallback(
    (theme: JsonTheme) => {
      updateSettings({ jsonTheme: theme });
    },
    [updateSettings],
  );

  const handleToggleArrayIndices = useCallback(() => {
    updateSettings({ jsonShowArrayIndices: !showArrayIndices });
  }, [showArrayIndices, updateSettings]);

  const handleToggleItemCounts = useCallback(() => {
    updateSettings({ jsonShowItemCounts: !showItemCounts });
  }, [showItemCounts, updateSettings]);

  const handleToggleSortKeysView = useCallback(() => {
    updateSession(tab.id, { jsonSortKeysView: !sortKeysView });
  }, [sortKeysView, tab.id, updateSession]);

  const handleFormatJson = useCallback(() => {
    if (isReadOnly) return;
    const formatted = formatJsonContent(rawContent, jsonIndent);
    if (formatted !== null && formatted !== rawContent) {
      updateTabContent(tab.id, formatted);
    }
  }, [isReadOnly, jsonIndent, rawContent, tab.id, updateTabContent]);

  const handleMinifyJson = useCallback(() => {
    if (isReadOnly) return;
    const minified = minifyJsonContent(rawContent);
    if (minified !== null && minified !== rawContent) {
      updateTabContent(tab.id, minified);
    }
  }, [isReadOnly, rawContent, tab.id, updateTabContent]);

  const handleSortJsonKeys = useCallback(() => {
    if (isReadOnly) return;
    const sorted = sortJsonContentKeys(rawContent, jsonIndent, "asc");
    if (sorted !== null && sorted !== rawContent) {
      updateTabContent(tab.id, sorted);
    }
  }, [isReadOnly, jsonIndent, rawContent, tab.id, updateTabContent]);

  const handleJumpToPath = useCallback(
    (jsonPath: string) => {
      const bridge = optionalEditor?.getPaneBridge();
      if (!bridge) return;
      const line = findLineForJsonPath(rawContent, jsonPath);
      if (line !== null) {
        bridge.goToLine(line, 1);
      }
    },
    [optionalEditor, rawContent],
  );

  // 2-Way Data-Binding Handlers delegated to pure jsonTableOps
  const commitNextData = useCallback(
    (next: unknown | null) => {
      if (next === null) return;
      updateTabContent(tab.id, stringifyJson(next, jsonIndent));
    },
    [jsonIndent, tab.id, updateTabContent],
  );

  const handleUpdateCell = useCallback(
    (rowIndex: number, column: string, newValue: string) => {
      if (!currentCandidate) return;
      commitNextData(
        updateJsonTableCell(
          data,
          currentCandidate,
          rowIndex,
          column,
          newValue,
          smartTypeCast,
        ),
      );
    },
    [commitNextData, currentCandidate, data, smartTypeCast],
  );

  const handleRenameColumn = useCallback(
    (oldColumn: string, newColumn: string) => {
      if (!currentCandidate) return;
      commitNextData(
        renameJsonTableColumn(data, currentCandidate, oldColumn, newColumn),
      );
    },
    [commitNextData, currentCandidate, data],
  );

  const handleDeleteRow = useCallback(
    (rowIndex: number) => {
      if (!currentCandidate) return;
      commitNextData(deleteJsonTableRow(data, currentCandidate, rowIndex));
    },
    [commitNextData, currentCandidate, data],
  );

  const handleDeleteColumn = useCallback(
    (column: string) => {
      if (!currentCandidate) return;
      commitNextData(deleteJsonTableColumn(data, currentCandidate, column));
    },
    [commitNextData, currentCandidate, data],
  );

  const handleMoveColumn = useCallback(
    (column: string, direction: "left" | "right") => {
      if (!currentCandidate) return;
      commitNextData(
        moveJsonTableColumn(data, currentCandidate, column, direction),
      );
    },
    [commitNextData, currentCandidate, data],
  );

  // Inject compact header actions into PreviewPanel
  useEffect(() => {
    if (error || !hasValue) {
      setHeaderActions?.(null);
      return;
    }

    setHeaderActions?.(
      <JsonPreviewActions
        viewMode={effectiveViewMode}
        isTableCompatible={tableAnalysis.isTableCompatible}
        candidates={tableAnalysis.candidates}
        activeCandidateIndex={activeCandidateIndex}
        searchQuery={
          effectiveViewMode === "table" ? tableSearchQuery : treeSearchQuery
        }
        fileBaseName={tab.name.replace(/\.[^/.]+$/, "")}
        isReadOnly={isReadOnly}
        jsonTheme={jsonTheme}
        showArrayIndices={showArrayIndices}
        showItemCounts={showItemCounts}
        sortKeysView={sortKeysView}
        onChangeViewMode={handleChangeViewMode}
        onSelectCandidate={handleSelectCandidate}
        onSearchQueryChange={handleSearchChange}
        onExpandAll={handleExpandAll}
        onCollapseAll={handleCollapseAll}
        onCopyPrettyJson={handleCopyPretty}
        onCopyMinifiedJson={handleCopyMinified}
        onChangeTheme={handleChangeTheme}
        onToggleArrayIndices={handleToggleArrayIndices}
        onToggleItemCounts={handleToggleItemCounts}
        onToggleSortKeysView={handleToggleSortKeysView}
        onFormatJson={handleFormatJson}
        onMinifyJson={handleMinifyJson}
        onSortJsonKeys={handleSortJsonKeys}
      />,
    );

    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    error,
    hasValue,
    effectiveViewMode,
    tableAnalysis,
    activeCandidateIndex,
    tableSearchQuery,
    treeSearchQuery,
    tab.name,
    isReadOnly,
    jsonTheme,
    showArrayIndices,
    showItemCounts,
    sortKeysView,
    handleChangeViewMode,
    handleSelectCandidate,
    handleSearchChange,
    handleExpandAll,
    handleCollapseAll,
    handleCopyPretty,
    handleCopyMinified,
    handleChangeTheme,
    handleToggleArrayIndices,
    handleToggleItemCounts,
    handleToggleSortKeysView,
    handleFormatJson,
    handleMinifyJson,
    handleSortJsonKeys,
  ]);

  // Register full-dataset print handler for both Table View and Tree View
  const tableSortState = session?.sortState;
  const tableShowRowNumbers = session?.showRowNumbers ?? defaultRowNumbers;

  useEffect(() => {
    if (!setPrintHandler) return;
    if (error || !hasValue) {
      setPrintHandler(null);
      return;
    }

    setPrintHandler(async () => {
      const { printJsonDocument, printTabularData } = await import(
        "../services/tablePrintService"
      );

      if (
        effectiveViewMode === "table" &&
        tableAnalysis.isTableCompatible &&
        currentCandidate
      ) {
        await printTabularData({
          title: tab.name,
          subtitle: currentCandidate.title,
          columns: currentCandidate.columns,
          rows: currentCandidate.rows,
          searchQuery: tableSearchQuery,
          sortState: tableSortState,
          showRowNumbers: tableShowRowNumbers,
          inferCellTypes: false,
        });
        return;
      }

      await printJsonDocument({
        title: tab.name,
        data: displayTreeData,
        indent: jsonIndent,
        jsonTheme,
        sortKeysView,
        searchQuery: treeSearchQuery,
        stats,
      });
    });

    return () => setPrintHandler(null);
  }, [
    setPrintHandler,
    error,
    hasValue,
    effectiveViewMode,
    tableAnalysis.isTableCompatible,
    currentCandidate,
    tab.name,
    tableSearchQuery,
    tableSortState,
    tableShowRowNumbers,
    displayTreeData,
    jsonIndent,
    jsonTheme,
    sortKeysView,
    treeSearchQuery,
    stats,
  ]);

  if (!rawContent.trim()) {
    return (
      <EmptyState
        icon={<Braces className="w-10 h-10 stroke-[1.25]" />}
        title="Empty JSON Document"
        description="Enter valid JSON in the editor to explore the interactive tree view."
      />
    );
  }

  if (error) {
    return (
      <EmptyState
        tone="danger"
        icon={<AlertCircle className="w-10 h-10 stroke-[1.25]" />}
        title="Invalid JSON Syntax"
        description="Fix the JSON formatting error in the editor to inspect the tree or table view."
        detail={error}
      />
    );
  }

  if (
    effectiveViewMode === "table" &&
    tableAnalysis.isTableCompatible &&
    currentCandidate
  ) {
    return (
      <div className="h-full w-full overflow-hidden">
        <DataTable
          tabId={tab.id}
          columns={currentCandidate.columns}
          rows={currentCandidate.rows}
          searchQuery={tableSearchQuery}
          defaultPageSize={defaultPageSize}
          defaultShowRowNumbers={defaultRowNumbers}
          onUpdateCell={handleUpdateCell}
          onRenameColumn={handleRenameColumn}
          onDeleteRow={handleDeleteRow}
          onDeleteColumn={handleDeleteColumn}
          onMoveColumn={handleMoveColumn}
          isReadOnly={isReadOnly}
        />
      </div>
    );
  }

  return (
    <JsonTreeView
      data={displayTreeData}
      colors={themeColors}
      defaultExpandDepth={defaultExpandDepth}
      expandSignal={expandSignal}
      showArrayIndices={showArrayIndices}
      showItemCounts={showItemCounts}
      searchQuery={treeSearchQuery}
      stats={
        stats ?? {
          nodeCount: 0,
          keyCount: 0,
          maxDepth: 0,
          rawBytes: 0,
          minifiedBytes: 0,
        }
      }
      onJumpToPath={optionalEditor ? handleJumpToPath : undefined}
    />
  );
};
