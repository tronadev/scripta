import React, { useMemo, useState } from "react";
import { Check, Copy, Search, BookOpen } from "lucide-react";
import {
  STDLIB_ENTRIES,
  type StdlibCategory,
  type StdlibEntry,
} from "../stdlib";
import { SegmentedControl } from "../../../shared/components/SegmentedControl";
import { EmptyState } from "../../../shared/components/EmptyState";
import { SampleTestPopover } from "./SampleTestPopover";

const CATEGORY_OPTIONS = [
  { value: "all", label: "All" },
  { value: "text", label: "Text" },
  { value: "data", label: "Data" },
  { value: "math", label: "Math" },
  { value: "encoding", label: "Encoding" },
] as const;

type FilterCategory = "all" | StdlibCategory;

export interface StdlibReferenceViewProps {
  onInsertSnippet?: (snippet: string) => void;
  compact?: boolean;
}

export const StdlibReferenceView: React.FC<StdlibReferenceViewProps> = ({
  onInsertSnippet,
  compact = false,
}) => {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FilterCategory>("all");
  const [copiedName, setCopiedName] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STDLIB_ENTRIES.filter((entry) => {
      if (category !== "all" && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.signature.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const handleCopy = async (entry: StdlibEntry) => {
    try {
      await navigator.clipboard.writeText(entry.snippet);
      setCopiedName(entry.name);
      window.setTimeout(() => {
        setCopiedName((prev) => (prev === entry.name ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="relative flex-1 min-w-[12rem] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search context.utils..."
            aria-label="Search standard library"
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-sm bg-[var(--bg-editor)] border border-[var(--border-color)] text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <SegmentedControl<FilterCategory>
          size="sm"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
          ariaLabel="Filter stdlib category"
        />
      </div>

      <p className="text-[0.6875rem] text-[var(--text-muted)] shrink-0">
        Built-in, zero-config helpers available under{" "}
        <code className="px-1 py-0.5 rounded bg-[var(--bg-editor)] border border-[var(--border-subtle)] text-[var(--accent)] font-mono">
          context.utils.*
        </code>{" "}
        (alias{" "}
        <code className="px-1 py-0.5 rounded bg-[var(--bg-editor)] border border-[var(--border-subtle)] font-mono">
          context.functions.*
        </code>
        ). Always up-to-date automatically.
      </p>

      <div className="flex-1 overflow-y-auto min-h-0 pr-1">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-7 h-7 stroke-[1.25]" />}
            title="No matching utilities"
            description="Try a different keyword or category filter."
          />
        ) : (
          <div
            className={`grid gap-2 ${compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}
          >
            {filtered.map((entry) => (
              <div
                key={entry.name}
                className="flex flex-col gap-1.5 p-2.5 rounded-sm bg-[var(--bg-editor)] border border-[var(--border-subtle)] hover:border-[var(--border-color)] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold font-mono text-[var(--accent)] truncate">
                        {entry.name}
                      </span>
                      <span className="text-[0.625rem] uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] shrink-0">
                        {entry.category}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <SampleTestPopover
                      sampleTest={entry.sampleTest}
                      scriptName={entry.name}
                    />
                    {onInsertSnippet && (
                      <button
                        type="button"
                        onClick={() => onInsertSnippet(entry.snippet)}
                        className="px-2 py-0.5 text-[0.6875rem] font-medium rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] hover:brightness-110 transition-all cursor-pointer"
                      >
                        Insert
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopy(entry)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[0.6875rem] rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
                      title="Copy snippet"
                    >
                      {copiedName === entry.name ? (
                        <>
                          <Check className="w-3 h-3 text-[var(--status-success-text)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-[0.6875rem] text-[var(--text-muted)] leading-snug">
                  {entry.description}
                </p>

                <code className="block text-[0.6875rem] font-mono text-[var(--text-highlight)] bg-[var(--bg-surface)] px-2 py-1 rounded-sm border border-[var(--border-subtle)] overflow-x-auto whitespace-nowrap">
                  {entry.signature}
                </code>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
