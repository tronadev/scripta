import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  LocateFixed,
  Route,
} from "lucide-react";
import type { JsonExpandDepth } from "../../../core/types/file.types";
import type { JsonThemeColors } from "../../../core/constants/jsonThemes";
import { formatByteSize } from "../../../core/utils/fileDetection";
import { formatJsonPathSegment } from "../../editor/services/jsonPathUtils";
import type { JsonDocumentStats } from "../services/jsonTableOps";

const LAZY_SLICE_SIZE = 100;

export interface ExpandSignal {
  version: number;
  mode: boolean | null;
}

export interface JsonTreeViewProps {
  data: unknown;
  colors: JsonThemeColors;
  defaultExpandDepth: JsonExpandDepth;
  expandSignal: ExpandSignal;
  showArrayIndices: boolean;
  showItemCounts: boolean;
  searchQuery: string;
  stats: JsonDocumentStats;
  onJumpToPath?: (jsonPath: string) => void;
}

function getEntries(
  value: Record<string, unknown> | unknown[],
): Array<readonly [string | number, unknown]> {
  if (Array.isArray(value)) {
    return value.map((v, i) => [i, v] as const);
  }
  return Object.entries(value);
}

function valueMatchesQuery(
  key: string | number | undefined,
  val: unknown,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) return false;
  if (key !== undefined && String(key).toLowerCase().includes(normalizedQuery)) {
    return true;
  }
  if (val === null) return "null".includes(normalizedQuery);
  if (typeof val !== "object") {
    return String(val).toLowerCase().includes(normalizedQuery);
  }
  return false;
}

function subtreeMatchesQuery(
  key: string | number | undefined,
  val: unknown,
  normalizedQuery: string,
  cache: WeakMap<object, boolean>,
): boolean {
  if (!normalizedQuery) return false;
  if (valueMatchesQuery(key, val, normalizedQuery)) return true;
  if (val === null || typeof val !== "object") return false;

  const cached = cache.get(val);
  if (cached !== undefined) return cached;

  const entries = getEntries(val as Record<string, unknown> | unknown[]);
  const hit = entries.some(([k, child]) =>
    subtreeMatchesQuery(k, child, normalizedQuery, cache),
  );
  cache.set(val, hit);
  return hit;
}

function countTreeMatches(
  value: unknown,
  normalizedQuery: string,
  key?: string | number,
): number {
  if (!normalizedQuery) return 0;
  let count = valueMatchesQuery(key, value, normalizedQuery) ? 1 : 0;
  if (value !== null && typeof value === "object") {
    const entries = getEntries(value as Record<string, unknown> | unknown[]);
    for (const [k, child] of entries) {
      count += countTreeMatches(child, normalizedQuery, k);
    }
  }
  return count;
}

function renderHighlightedText(
  text: string,
  normalizedQuery: string,
): React.ReactNode {
  if (!normalizedQuery) return text;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(normalizedQuery);
  if (idx === -1) return text;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  let matchIdx = idx;
  let keyCounter = 0;

  while (matchIdx !== -1) {
    if (matchIdx > cursor) {
      parts.push(text.slice(cursor, matchIdx));
    }
    parts.push(
      <mark
        key={keyCounter++}
        className="rounded-xs px-0.5 bg-[var(--accent-yellow)]/30 text-[var(--text-highlight)]"
      >
        {text.slice(matchIdx, matchIdx + normalizedQuery.length)}
      </mark>,
    );
    cursor = matchIdx + normalizedQuery.length;
    matchIdx = lower.indexOf(normalizedQuery, cursor);
  }
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return parts;
}

function formatCopyValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === null || typeof value !== "object") return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

interface NodeHoverActionsProps {
  jsonPath: string;
  value: unknown;
  onJumpToPath?: (jsonPath: string) => void;
}

const NodeHoverActions: React.FC<NodeHoverActionsProps> = ({
  jsonPath,
  value,
  onJumpToPath,
}) => {
  const [copiedKind, setCopiedKind] = useState<"path" | "value" | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flash = (kind: "path" | "value") => {
    setCopiedKind(kind);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopiedKind(null), 1200);
  };

  const handleCopyPath = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(jsonPath);
      flash("path");
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyValue = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(formatCopyValue(value));
      flash("value");
    } catch {
      // Clipboard unavailable
    }
  };

  const handleJump = (e: React.MouseEvent) => {
    e.stopPropagation();
    onJumpToPath?.(jsonPath);
  };

  return (
    <span className="ml-auto pl-2 hidden group-hover:inline-flex items-center gap-0.5 shrink-0 select-none">
      <button
        type="button"
        onClick={(e) => {
          void handleCopyPath(e);
        }}
        title={`Copy JSONPath (${jsonPath})`}
        aria-label={`Copy JSONPath ${jsonPath}`}
        className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        {copiedKind === "path" ? (
          <Check className="w-3 h-3 text-[var(--accent)]" />
        ) : (
          <Route className="w-3 h-3" />
        )}
      </button>
      <button
        type="button"
        onClick={(e) => {
          void handleCopyValue(e);
        }}
        title="Copy value"
        aria-label={`Copy value at ${jsonPath}`}
        className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
      >
        {copiedKind === "value" ? (
          <Check className="w-3 h-3 text-[var(--accent)]" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
      </button>
      {onJumpToPath && jsonPath !== "$" && (
        <button
          type="button"
          onClick={handleJump}
          title="Jump to line in editor"
          aria-label={`Jump to ${jsonPath} in editor`}
          className="p-0.5 rounded text-[var(--text-subtle)] hover:text-[var(--accent)] hover:bg-[var(--bg-surface-elevated)] transition-colors cursor-pointer"
        >
          <LocateFixed className="w-3 h-3" />
        </button>
      )}
    </span>
  );
};

interface JsonNodeProps {
  name?: string | number;
  parentIsArray?: boolean;
  value: unknown;
  depth: number;
  jsonPath: string;
  defaultExpandDepth: JsonExpandDepth;
  expandSignal: ExpandSignal;
  isLast?: boolean;
  colors: JsonThemeColors;
  showArrayIndices: boolean;
  showItemCounts: boolean;
  normalizedQuery: string;
  matchCache: WeakMap<object, boolean>;
  onJumpToPath?: (jsonPath: string) => void;
}

const computeInitialOpen = (
  depth: number,
  defaultExpandDepth: JsonExpandDepth,
): boolean => {
  if (defaultExpandDepth === -1) return true;
  if (defaultExpandDepth === 0) return depth === 0;
  return depth < defaultExpandDepth;
};

const JsonNode: React.FC<JsonNodeProps> = React.memo(
  ({
    name,
    parentIsArray = false,
    value,
    depth,
    jsonPath,
    defaultExpandDepth,
    expandSignal,
    isLast = true,
    colors,
    showArrayIndices,
    showItemCounts,
    normalizedQuery,
    matchCache,
    onJumpToPath,
  }) => {
    const isObject = value !== null && typeof value === "object";
    const isArray = Array.isArray(value);

    const [isOpen, setIsOpen] = useState<boolean>(() => {
      if (expandSignal.mode === true) return true;
      if (expandSignal.mode === false) return depth === 0;
      return computeInitialOpen(depth, defaultExpandDepth);
    });
    const [visibleLimit, setVisibleLimit] = useState(LAZY_SLICE_SIZE);
    const [prevSignalVersion, setPrevSignalVersion] = useState(
      expandSignal.version,
    );

    // Adjust open state synchronously during render when expandSignal bumps (avoids effect cascading renders & DOM remounts)
    if (prevSignalVersion !== expandSignal.version) {
      setPrevSignalVersion(expandSignal.version);
      if (expandSignal.mode === true) {
        setIsOpen(true);
      } else if (expandSignal.mode === false) {
        setIsOpen(depth === 0);
      } else {
        setIsOpen(computeInitialOpen(depth, defaultExpandDepth));
      }
    }

    const hasSubtreeMatch = useMemo(() => {
      if (!normalizedQuery || !isObject) return false;
      return subtreeMatchesQuery(name, value, normalizedQuery, matchCache);
    }, [normalizedQuery, isObject, name, value, matchCache]);

    const effectiveOpen = normalizedQuery ? isOpen || hasSubtreeMatch : isOpen;
    const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

    const showKeyLabel =
      name !== undefined && (!parentIsArray || showArrayIndices);

    const renderKey = () => {
      if (!showKeyLabel) return null;
      const rawLabel =
        typeof name === "string" ? `"${name}"` : String(name);
      return (
        <span style={{ color: colors.key }} className="font-medium shrink-0">
          {renderHighlightedText(rawLabel, normalizedQuery)}:
        </span>
      );
    };

    const renderPrimitive = (val: unknown) => {
      if (val === null) {
        return (
          <span
            style={{ color: colors.nullValue }}
            className="font-semibold italic"
          >
            {renderHighlightedText("null", normalizedQuery)}
          </span>
        );
      }
      if (val === undefined) {
        return (
          <span className="text-[var(--text-subtle)] font-semibold italic">
            undefined
          </span>
        );
      }
      switch (typeof val) {
        case "string":
          return (
            <span style={{ color: colors.string }}>
              "{renderHighlightedText(val, normalizedQuery)}"
            </span>
          );
        case "number":
          return (
            <span style={{ color: colors.number }} className="font-mono">
              {renderHighlightedText(String(val), normalizedQuery)}
            </span>
          );
        case "boolean":
          return (
            <span style={{ color: colors.boolean }} className="font-bold">
              {renderHighlightedText(val ? "true" : "false", normalizedQuery)}
            </span>
          );
        default:
          return (
            <span className="text-[var(--text-main)]">
              {renderHighlightedText(String(val), normalizedQuery)}
            </span>
          );
      }
    };

    const comma = !isLast && <span style={{ color: colors.bracket }}>,</span>;

    if (!isObject) {
      const isDirectHit =
        normalizedQuery !== "" &&
        valueMatchesQuery(name, value, normalizedQuery);
      return (
        <div
          className={`flex items-start gap-1 py-0.5 rounded px-1 font-mono text-xs group transition-colors ${
            isDirectHit
              ? "bg-[var(--accent-yellow)]/10"
              : "hover:bg-[var(--bg-surface-elevated)]/40"
          }`}
        >
          {renderKey()}
          <span className="break-all min-w-0">
            {renderPrimitive(value)}
            {comma}
          </span>
          <NodeHoverActions
            jsonPath={jsonPath}
            value={value}
            onJumpToPath={onJumpToPath}
          />
        </div>
      );
    }

    const entries = getEntries(value as Record<string, unknown> | unknown[]);
    const itemCount = entries.length;
    const openBracket = isArray ? "[" : "{";
    const closeBracket = isArray ? "]" : "}";

    const visibleEntries =
      normalizedQuery || itemCount <= visibleLimit
        ? entries
        : entries.slice(0, visibleLimit);
    const remainingCount = itemCount - visibleEntries.length;

    return (
      <div className="font-mono text-xs select-text">
        <div
          onClick={toggle}
          className="flex items-center gap-1 py-0.5 hover:bg-[var(--bg-surface-elevated)]/60 rounded px-1 cursor-pointer select-none group"
        >
          <span className="text-[var(--text-subtle)] group-hover:text-[var(--text-highlight)] transition-colors p-0.5">
            {effectiveOpen ? (
              <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            )}
          </span>

          {renderKey()}

          <span style={{ color: colors.bracket }} className="font-bold">
            {openBracket}
          </span>

          {!effectiveOpen && (
            <>
              {showItemCounts && (
                <span
                  style={{
                    backgroundColor: colors.countBadgeBg,
                    color: colors.countBadgeText,
                    borderColor: colors.countBadgeBorder,
                  }}
                  className="px-1.5 py-0.2 rounded border text-[0.625rem] font-semibold mx-1"
                >
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              )}
              <span style={{ color: colors.bracket }} className="font-bold">
                {closeBracket}
              </span>
              {comma}
            </>
          )}

          <NodeHoverActions
            jsonPath={jsonPath}
            value={value}
            onJumpToPath={onJumpToPath}
          />
        </div>

        {effectiveOpen && (
          <div className="pl-4 border-l border-[var(--border-color)] ml-2.5 my-0.5 space-y-0.5">
            {itemCount === 0 ? (
              <div className="text-[var(--text-subtle)] italic pl-1 py-0.5">
                empty
              </div>
            ) : (
              <>
                {visibleEntries.map(([childKey, childVal], idx) => (
                  <JsonNode
                    key={childKey}
                    name={childKey}
                    parentIsArray={isArray}
                    value={childVal}
                    depth={depth + 1}
                    jsonPath={`${jsonPath}${formatJsonPathSegment(childKey)}`}
                    defaultExpandDepth={defaultExpandDepth}
                    expandSignal={expandSignal}
                    isLast={idx === itemCount - 1}
                    colors={colors}
                    showArrayIndices={showArrayIndices}
                    showItemCounts={showItemCounts}
                    normalizedQuery={normalizedQuery}
                    matchCache={matchCache}
                    onJumpToPath={onJumpToPath}
                  />
                ))}
                {remainingCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleLimit((prev) => prev + LAZY_SLICE_SIZE)
                    }
                    className="ml-1 my-1 px-2 py-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-surface-elevated)] text-[0.6875rem] text-[var(--accent)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
                  >
                    Show {Math.min(LAZY_SLICE_SIZE, remainingCount)} more (
                    {remainingCount} remaining)
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {effectiveOpen && (
          <div
            style={{ color: colors.bracket }}
            className="pl-4 py-0.5 font-bold select-none"
          >
            {closeBracket}
            {comma}
          </div>
        )}
      </div>
    );
  },
);

JsonNode.displayName = "JsonNode";

/**
 * Interactive JSON tree renderer with non-remounting expand/collapse,
 * search highlighting with auto-expand, hover path/value/jump actions,
 * lazy slicing for large containers, and a compact stats footer.
 */
export const JsonTreeView: React.FC<JsonTreeViewProps> = ({
  data,
  colors,
  defaultExpandDepth,
  expandSignal,
  showArrayIndices,
  showItemCounts,
  searchQuery,
  stats,
  onJumpToPath,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchCache = useMemo(
    () => new WeakMap<object, boolean>(),
    // Re-create cache whenever data or query changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, normalizedQuery],
  );

  const matchCount = useMemo(
    () => (normalizedQuery ? countTreeMatches(data, normalizedQuery) : 0),
    [data, normalizedQuery],
  );

  return (
    <div className="h-full w-full flex flex-col bg-[var(--bg-preview)] overflow-hidden">
      <div className="flex-1 w-full overflow-auto p-4 select-text">
        <JsonNode
          value={data}
          depth={0}
          jsonPath="$"
          defaultExpandDepth={defaultExpandDepth}
          expandSignal={expandSignal}
          isLast={true}
          colors={colors}
          showArrayIndices={showArrayIndices}
          showItemCounts={showItemCounts}
          normalizedQuery={normalizedQuery}
          matchCache={matchCache}
          onJumpToPath={onJumpToPath}
        />
      </div>

      {/* Compact Stats Footer */}
      <div className="shrink-0 h-6 px-3 flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-toolbar)] text-[0.625rem] font-mono text-[var(--text-subtle)] select-none">
        <div className="flex items-center gap-3 min-w-0 truncate">
          <span>{stats.keyCount} keys</span>
          <span>depth {stats.maxDepth}</span>
          <span>
            {formatByteSize(stats.rawBytes)} raw ·{" "}
            {formatByteSize(stats.minifiedBytes)} min
          </span>
        </div>
        {normalizedQuery && (
          <span
            className={
              matchCount > 0
                ? "text-[var(--accent)] font-semibold shrink-0"
                : "text-[var(--status-danger-text)] font-semibold shrink-0"
            }
          >
            {matchCount} {matchCount === 1 ? "match" : "matches"}
          </span>
        )}
      </div>
    </div>
  );
};
