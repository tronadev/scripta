import type { JsonIndentOption, JsonTheme } from "../../../core/types/file.types";
import { resolveJsonThemeColors } from "../../../core/constants/jsonThemes";
import { formatByteSize } from "../../../core/utils/fileDetection";
import { printLiveElement } from "../../../core/utils/printUtils";
import { dialog } from "../../../shared/dialog/dialogStore";
import type { JsonDocumentStats } from "./jsonTableOps";
import { stringifyJson } from "./jsonTableOps";
import { analyzeCellValue, getNumericColumns } from "./tableCellFormat";
import {
  DEFAULT_SORT_STATE,
  filterAndSortTableRows,
  type SortState,
} from "./tableDataOps";

export const TABLE_PRINT_CONFIRM_ROW_THRESHOLD = 1500;
export const JSON_PRINT_CONFIRM_BYTES_THRESHOLD = 300_000;
export const JSON_PRINT_HIGHLIGHT_BYTES_LIMIT = 150_000;

export interface PrintTabularDataOptions {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: Record<string, unknown>[];
  searchQuery?: string;
  sortState?: SortState;
  showRowNumbers?: boolean;
  inferCellTypes?: boolean;
}

export interface PrintJsonDocumentOptions {
  title: string;
  data: unknown;
  indent: JsonIndentOption;
  jsonTheme: JsonTheme;
  sortKeysView?: boolean;
  searchQuery?: string;
  stats?: JsonDocumentStats | null;
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

function createMetaHeader(
  title: string,
  metaParts: string[],
  subtitle?: string,
): HTMLElement {
  const header = document.createElement("header");
  header.className = "scripta-print-doc-header";

  const titleRow = document.createElement("div");
  titleRow.className = "scripta-print-doc-title-row";

  const h1 = document.createElement("h1");
  h1.className = "scripta-print-doc-title";
  h1.textContent = title;
  titleRow.appendChild(h1);

  if (subtitle) {
    const sub = document.createElement("span");
    sub.className = "scripta-print-doc-subtitle";
    sub.textContent = subtitle;
    titleRow.appendChild(sub);
  }

  header.appendChild(titleRow);

  if (metaParts.length > 0) {
    const meta = document.createElement("div");
    meta.className = "scripta-print-doc-meta";
    meta.textContent = metaParts.join(" · ");
    header.appendChild(meta);
  }

  return header;
}

const SHARED_HEADER_PRINT_CSS = `
  .scripta-print-doc-header {
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1.5px solid #cbd5e1;
  }
  .scripta-print-doc-title-row {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }
  .scripta-print-doc-title {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: #020617;
  }
  .scripta-print-doc-subtitle {
    font-family: var(--font-mono);
    font-size: 11px;
    color: #475569;
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    border-radius: 4px;
    padding: 1px 6px;
  }
  .scripta-print-doc-meta {
    margin-top: 4px;
    font-size: 11px;
    color: #475569;
  }
`;

const TABLE_PRINT_CSS = `
  ${SHARED_HEADER_PRINT_CSS}
  .scripta-print-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10px;
    line-height: 1.35;
    color: #0f172a;
    table-layout: auto;
  }
  .scripta-print-table thead {
    display: table-header-group;
  }
  .scripta-print-table tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .scripta-print-table tbody tr:nth-child(even) td {
    background-color: #f8fafc !important;
  }
  .scripta-print-table th,
  .scripta-print-table td {
    padding: 4px 6px;
    border: 1px solid #cbd5e1 !important;
    text-align: left;
    vertical-align: top;
    word-break: break-word;
  }
  .scripta-print-table th {
    background-color: #f1f5f9 !important;
    color: #020617 !important;
    font-weight: 600;
    border-bottom: 2px solid #94a3b8 !important;
  }
  .scripta-print-table .is-num {
    text-align: right;
    font-variant-numeric: tabular-nums;
    font-family: var(--font-mono);
  }
  .scripta-print-table .is-row-num {
    width: 34px;
    text-align: center;
    color: #64748b;
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    background-color: #f8fafc !important;
  }
  .scripta-print-table .is-empty {
    color: #94a3b8;
    font-style: italic;
  }
  .scripta-print-table .is-bool {
    display: inline-block;
    padding: 0 5px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 600;
    font-family: var(--font-mono);
  }
  .scripta-print-table .is-bool-true {
    color: #166534;
    background: rgba(21, 128, 61, 0.1) !important;
    border: 1px solid rgba(21, 128, 61, 0.3);
  }
  .scripta-print-table .is-bool-false {
    color: #991b1b;
    background: rgba(185, 28, 28, 0.08) !important;
    border: 1px solid rgba(185, 28, 28, 0.25);
  }
  .scripta-print-table .is-complex {
    font-family: var(--font-mono);
    font-size: 9px;
    color: #334155;
  }
`;

/**
 * Renders the complete filtered and sorted tabular dataset (bypassing pagination)
 * into a clean detached print DOM with repeating <thead> headers.
 */
export async function printTabularData(
  options: PrintTabularDataOptions,
): Promise<boolean> {
  const {
    title,
    subtitle,
    columns,
    rows,
    searchQuery = "",
    sortState = DEFAULT_SORT_STATE,
    showRowNumbers = true,
    inferCellTypes = false,
  } = options;

  const processedRows = filterAndSortTableRows(
    rows,
    columns,
    searchQuery,
    sortState,
  );

  if (processedRows.length > TABLE_PRINT_CONFIRM_ROW_THRESHOLD) {
    const confirmed = await dialog.confirm({
      title: "Print Large Table?",
      message: `This table contains ${processedRows.length.toLocaleString()} rows. Generating a full print preview may take a few seconds and produce many pages. Continue?`,
      confirmText: "Print All Rows",
      variant: "warning",
    });
    if (!confirmed) return false;
  }

  const numericColumns = getNumericColumns(columns, rows, inferCellTypes);
  const container = document.createElement("div");

  const metaParts: string[] = [
    processedRows.length === rows.length
      ? `${processedRows.length.toLocaleString()} rows`
      : `${processedRows.length.toLocaleString()} of ${rows.length.toLocaleString()} rows`,
    `${columns.length.toLocaleString()} columns`,
  ];
  if (searchQuery.trim()) {
    metaParts.push(`Filter: "${searchQuery.trim()}"`);
  }
  if (sortState.column && sortState.direction) {
    metaParts.push(`Sorted by ${sortState.column} (${sortState.direction})`);
  }

  container.appendChild(createMetaHeader(title, metaParts, subtitle));

  const table = document.createElement("table");
  table.className = "scripta-print-table";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  if (showRowNumbers) {
    const numTh = document.createElement("th");
    numTh.className = "is-row-num";
    numTh.textContent = "#";
    headerRow.appendChild(numTh);
  }

  for (const col of columns) {
    const th = document.createElement("th");
    if (numericColumns.has(col)) {
      th.className = "is-num";
    }
    th.textContent = col;
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (let i = 0; i < processedRows.length; i++) {
    const { row } = processedRows[i];
    const tr = document.createElement("tr");

    if (showRowNumbers) {
      const idxTd = document.createElement("td");
      idxTd.className = "is-row-num";
      idxTd.textContent = String(i + 1);
      tr.appendChild(idxTd);
    }

    for (const col of columns) {
      const td = document.createElement("td");
      const rawVal = row[col];
      const analyzed = analyzeCellValue(rawVal, {
        inferStringTypes: inferCellTypes,
      });

      if (numericColumns.has(col)) {
        td.classList.add("is-num");
      }

      switch (analyzed.kind) {
        case "empty": {
          td.classList.add("is-empty");
          td.textContent = "—";
          break;
        }
        case "nullish": {
          td.classList.add("is-empty");
          td.textContent = analyzed.displayText ?? "null";
          break;
        }
        case "boolean": {
          const badge = document.createElement("span");
          badge.className = `is-bool ${analyzed.boolValue ? "is-bool-true" : "is-bool-false"}`;
          badge.textContent = analyzed.displayText ?? String(analyzed.boolValue);
          td.appendChild(badge);
          break;
        }
        case "number": {
          td.classList.add("is-num");
          td.textContent = analyzed.displayText ?? String(rawVal);
          break;
        }
        case "shallow-array":
        case "shallow-object":
        case "complex": {
          td.classList.add("is-complex");
          td.textContent = JSON.stringify(rawVal);
          break;
        }
        case "primitive":
        default: {
          td.textContent = analyzed.displayText ?? String(rawVal ?? "");
          break;
        }
      }

      tr.appendChild(td);
    }

    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  container.appendChild(table);

  printLiveElement(container, { title, extraCss: TABLE_PRINT_CSS });
  return true;
}

const JSON_TOKEN_RE =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\],:]/g;

function appendHighlightedJson(
  pre: HTMLPreElement,
  formattedJson: string,
  colors: ReturnType<typeof resolveJsonThemeColors>,
): void {
  const fragment = document.createDocumentFragment();
  let lastIndex = 0;

  for (const match of formattedJson.matchAll(JSON_TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      fragment.appendChild(
        document.createTextNode(formattedJson.slice(lastIndex, start)),
      );
    }

    const token = match[0];
    const stringLiteral = match[1];
    const colonSuffix = match[2];
    const keyword = match[3];

    if (stringLiteral !== undefined) {
      if (colonSuffix !== undefined) {
        const keySpan = document.createElement("span");
        keySpan.style.color = colors.key;
        keySpan.style.fontWeight = "600";
        keySpan.textContent = stringLiteral;
        fragment.appendChild(keySpan);

        const colonSpan = document.createElement("span");
        colonSpan.style.color = colors.bracket;
        colonSpan.textContent = colonSuffix;
        fragment.appendChild(colonSpan);
      } else {
        const strSpan = document.createElement("span");
        strSpan.style.color = colors.string;
        strSpan.textContent = stringLiteral;
        fragment.appendChild(strSpan);
      }
    } else if (keyword === "true" || keyword === "false") {
      const boolSpan = document.createElement("span");
      boolSpan.style.color = colors.boolean;
      boolSpan.style.fontWeight = "600";
      boolSpan.textContent = token;
      fragment.appendChild(boolSpan);
    } else if (keyword === "null") {
      const nullSpan = document.createElement("span");
      nullSpan.style.color = colors.nullValue;
      nullSpan.style.fontStyle = "italic";
      nullSpan.textContent = token;
      fragment.appendChild(nullSpan);
    } else if (/^[{}[\],:]$/.test(token)) {
      const punctSpan = document.createElement("span");
      punctSpan.style.color = colors.bracket;
      punctSpan.textContent = token;
      fragment.appendChild(punctSpan);
    } else {
      const numSpan = document.createElement("span");
      numSpan.style.color = colors.number;
      numSpan.textContent = token;
      fragment.appendChild(numSpan);
    }

    lastIndex = start + token.length;
  }

  if (lastIndex < formattedJson.length) {
    fragment.appendChild(
      document.createTextNode(formattedJson.slice(lastIndex)),
    );
  }

  pre.appendChild(fragment);
}

const JSON_PRINT_CSS = `
  ${SHARED_HEADER_PRINT_CSS}
  .scripta-print-json-pre {
    margin: 0;
    padding: 0;
    font-family: var(--font-mono);
    font-size: 10.5px;
    line-height: 1.5;
    color: #0f172a;
    background: #ffffff !important;
    border: none !important;
    white-space: pre-wrap !important;
    overflow-wrap: anywhere !important;
    word-break: break-word !important;
  }
`;

/**
 * Prints the full formatted JSON document using light-mode syntax colors,
 * bypassing UI tree collapse state and lazy slicing.
 */
export async function printJsonDocument(
  options: PrintJsonDocumentOptions,
): Promise<boolean> {
  const {
    title,
    data,
    indent,
    jsonTheme,
    sortKeysView = false,
    searchQuery = "",
    stats,
  } = options;

  const formattedJson = stringifyJson(data, indent);
  const byteLength = getUtf8ByteLength(formattedJson);

  if (byteLength > JSON_PRINT_CONFIRM_BYTES_THRESHOLD) {
    const confirmed = await dialog.confirm({
      title: "Print Large JSON Document?",
      message: `This formatted JSON is ${formatByteSize(byteLength)}. Printing the complete document may take a few seconds and produce many pages. Continue?`,
      confirmText: "Print Full JSON",
      variant: "warning",
    });
    if (!confirmed) return false;
  }

  const container = document.createElement("div");

  const metaParts: string[] = [formatByteSize(byteLength)];
  if (stats) {
    metaParts.push(`${stats.keyCount.toLocaleString()} keys`);
    metaParts.push(`depth ${stats.maxDepth}`);
  }
  if (sortKeysView) {
    metaParts.push("Keys sorted A–Z");
  }
  if (searchQuery.trim()) {
    metaParts.push(`Full document printed (filter "${searchQuery.trim()}" ignored)`);
  }

  container.appendChild(createMetaHeader(title, metaParts, "JSON"));

  const pre = document.createElement("pre");
  pre.className = "scripta-print-json-pre";

  if (byteLength <= JSON_PRINT_HIGHLIGHT_BYTES_LIMIT) {
    const lightColors = resolveJsonThemeColors(jsonTheme, false);
    appendHighlightedJson(pre, formattedJson, lightColors);
  } else {
    pre.textContent = formattedJson;
  }

  container.appendChild(pre);
  printLiveElement(container, { title, extraCss: JSON_PRINT_CSS });
  return true;
}
