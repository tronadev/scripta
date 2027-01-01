import React, { useMemo, useState } from "react";
import { FileCode2, FileText, Image as ImageIcon, Tag } from "lucide-react";
import { EmptyState } from "../../../../shared/components/EmptyState";
import { InlineBanner } from "../../../../shared/components/InlineBanner";
import { SegmentedControl } from "../../../../shared/components/SegmentedControl";
import { computeLineDiff } from "../../engine/lineDiff";
import type {
  TabConflictItem,
  TabConflictKind,
} from "../../engine/tabConflictAnalyzer";

type DiffViewMode = "diff" | "local" | "remote";

const KIND_DESCRIPTIONS: Record<TabConflictKind, string> = {
  unchanged: "Local and remote versions are identical.",
  "both-modified": "Modified both locally and on cloud.",
  "local-modified": "Modified locally only (remote matches last sync).",
  "remote-modified": "Modified on cloud only (local matches last sync).",
  "local-added": "Created locally since last sync.",
  "remote-added": "Created on cloud since last sync.",
  "local-deleted": "Deleted locally since last sync (unchanged on cloud).",
  "remote-deleted": "Deleted on cloud since last sync (unchanged locally).",
  "local-modified-remote-deleted":
    "Modified locally, but deleted on cloud since last sync.",
  "remote-modified-local-deleted":
    "Deleted locally, but modified on cloud since last sync.",
  "local-only": "Exists only locally (2-way compare: origin unknown).",
  "remote-only": "Exists only on cloud (2-way compare: origin unknown).",
};

interface ConflictDiffViewerProps {
  item: TabConflictItem;
}

export const ConflictDiffViewer: React.FC<ConflictDiffViewerProps> = ({
  item,
}) => {
  const hasLocal = Boolean(item.localTab);
  const hasRemote = Boolean(item.remoteTab);
  const isImage = Boolean(
    item.localTab?.imageDataUrl || item.remoteTab?.imageDataUrl,
  );
  const canDiff = hasLocal && hasRemote && !isImage;

  const [viewMode, setViewMode] = useState<DiffViewMode>(
    canDiff ? "diff" : hasLocal ? "local" : "remote",
  );

  const lineDiff = useMemo(() => {
    if (!canDiff || !item.localTab || !item.remoteTab) return null;
    if (item.localTab.content === item.remoteTab.content) {
      return { tooLarge: false, hunks: [], addedCount: 0, removedCount: 0 };
    }
    return computeLineDiff(item.localTab.content, item.remoteTab.content);
  }, [canDiff, item.localTab, item.remoteTab]);

  const metadataChips = useMemo(() => {
    const chips: string[] = [];
    const m = item.metadataDiff;
    if (m.renamed) chips.push(`Renamed: ${m.renamed.local} ↔ ${m.renamed.remote}`);
    if (m.language)
      chips.push(`Language: ${m.language.local} ↔ ${m.language.remote}`);
    if (m.pinned)
      chips.push(
        `Pinned: ${m.pinned.local ? "Yes" : "No"} ↔ ${m.pinned.remote ? "Yes" : "No"}`,
      );
    if (m.locked)
      chips.push(
        `Locked: ${m.locked.local ? "Yes" : "No"} ↔ ${m.locked.remote ? "Yes" : "No"}`,
      );
    if (m.encoding)
      chips.push(`Encoding: ${m.encoding.local} ↔ ${m.encoding.remote}`);
    if (m.lineEnding)
      chips.push(`EOL: ${m.lineEnding.local} ↔ ${m.lineEnding.remote}`);
    if (m.groupChanged) chips.push("Group changed");
    if (m.bookmarksChanged) chips.push("Bookmarks changed");
    return chips;
  }, [item.metadataDiff]);

  const tabOptions = useMemo(() => {
    const opts: Array<{ value: DiffViewMode; label: string; disabled?: boolean }> =
      [];
    if (canDiff) {
      opts.push({ value: "diff", label: "Diff" });
    }
    opts.push({ value: "local", label: "Local", disabled: !hasLocal });
    opts.push({ value: "remote", label: "Remote", disabled: !hasRemote });
    return opts;
  }, [canDiff, hasLocal, hasRemote]);

  const displayName = item.localTab?.name ?? item.remoteTab?.name ?? item.tabId;

  const activeMode: DiffViewMode =
    viewMode === "diff" && !canDiff
      ? hasLocal
        ? "local"
        : "remote"
      : viewMode === "local" && !hasLocal
        ? "remote"
        : viewMode === "remote" && !hasRemote
          ? "local"
          : viewMode;

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2 shrink-0">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              {isImage ? (
                <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
              )}
              <h4 className="text-xs font-semibold text-[var(--text-highlight)] truncate">
                {displayName}
              </h4>
              {lineDiff && !lineDiff.tooLarge && (
                <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-mono shrink-0">
                  <span style={{ color: "var(--status-success-text)" }}>
                    +{lineDiff.addedCount}
                  </span>
                  <span style={{ color: "var(--status-danger-text)" }}>
                    -{lineDiff.removedCount}
                  </span>
                </span>
              )}
            </div>
            <p className="text-[0.6875rem] text-[var(--text-muted)]">
              {KIND_DESCRIPTIONS[item.kind]}
            </p>
          </div>

          <SegmentedControl<DiffViewMode>
            options={tabOptions}
            value={activeMode}
            onChange={setViewMode}
            ariaLabel="Diff view mode"
            size="sm"
          />
        </div>

        {metadataChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {metadataChips.map((chip) => (
              <span
                key={chip}
                style={{
                  backgroundColor: "var(--status-info-bg)",
                  borderColor: "var(--status-info-border)",
                  color: "var(--status-info-text)",
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[0.625rem] font-medium"
              >
                <Tag className="w-2.5 h-2.5 shrink-0" />
                <span>{chip}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Viewer body */}
      <div className="flex-1 overflow-auto min-h-0 bg-[var(--bg-app)]">
        {isImage ? (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="text-[0.6875rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Local Image
              </div>
              {item.localTab?.imageDataUrl ? (
                <div className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center">
                  <img
                    src={item.localTab.imageDataUrl}
                    alt={item.localTab.name}
                    className="max-h-72 object-contain rounded"
                  />
                </div>
              ) : (
                <EmptyState
                  icon={<ImageIcon className="w-6 h-6" />}
                  title="No local image"
                  className="py-10"
                />
              )}
            </div>
            <div className="space-y-2">
              <div className="text-[0.6875rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Remote Image
              </div>
              {item.remoteTab?.imageDataUrl ? (
                <div className="p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center">
                  <img
                    src={item.remoteTab.imageDataUrl}
                    alt={item.remoteTab.name}
                    className="max-h-72 object-contain rounded"
                  />
                </div>
              ) : (
                <EmptyState
                  icon={<ImageIcon className="w-6 h-6" />}
                  title="No remote image"
                  className="py-10"
                />
              )}
            </div>
          </div>
        ) : activeMode === "diff" && lineDiff ? (
          lineDiff.tooLarge ? (
            <div className="p-4 space-y-3">
              <InlineBanner
                variant="warning"
                dismissible={false}
                message="This file is too large for inline diff comparison. Switch to Local or Remote to inspect each version."
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode("local")}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-xs font-medium text-[var(--text-main)] cursor-pointer"
                >
                  View Local
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("remote")}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-xs font-medium text-[var(--text-main)] cursor-pointer"
                >
                  View Remote
                </button>
              </div>
            </div>
          ) : lineDiff.hunks.length === 0 ? (
            <div className="p-4">
              <InlineBanner
                variant="info"
                dismissible={false}
                message={
                  metadataChips.length > 0
                    ? "File text is identical — only metadata differs between local and remote."
                    : "File text is identical between local and remote."
                }
              />
            </div>
          ) : (
            <div className="font-mono text-[0.75rem] leading-5">
              {lineDiff.hunks.map((hunk, hunkIdx) => (
                <div key={`${hunk.oldStart}-${hunk.newStart}-${hunkIdx}`}>
                  <div
                    style={{
                      backgroundColor: "var(--status-info-bg)",
                      color: "var(--status-info-text)",
                      borderColor: "var(--border-subtle)",
                    }}
                    className="px-3 py-1 text-[0.6875rem] border-y select-none"
                  >
                    @@ -{hunk.oldStart},{hunk.oldLines} +{hunk.newStart},
                    {hunk.newLines} @@
                  </div>
                  {hunk.lines.map((line, lineIdx) => {
                    const rowStyle: React.CSSProperties | undefined =
                      line.kind === "add"
                        ? {
                            backgroundColor: "var(--status-success-bg)",
                            color: "var(--status-success-text)",
                          }
                        : line.kind === "remove"
                          ? {
                              backgroundColor: "var(--status-danger-bg)",
                              color: "var(--status-danger-text)",
                            }
                          : undefined;
                    const marker =
                      line.kind === "add"
                        ? "+"
                        : line.kind === "remove"
                          ? "-"
                          : " ";
                    return (
                      <div
                        key={`${hunkIdx}-${lineIdx}`}
                        style={rowStyle}
                        className="flex whitespace-pre px-2 min-w-fit"
                      >
                        <span className="w-10 shrink-0 text-right pr-2 text-[var(--text-subtle)] select-none opacity-80">
                          {line.oldLineNumber ?? ""}
                        </span>
                        <span className="w-10 shrink-0 text-right pr-2 text-[var(--text-subtle)] select-none opacity-80">
                          {line.newLineNumber ?? ""}
                        </span>
                        <span className="w-4 shrink-0 select-none font-semibold">
                          {marker}
                        </span>
                        <span className="pr-4">{line.content || " "}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )
        ) : activeMode === "local" ? (
          item.localTab ? (
            <pre className="p-4 font-mono text-[0.75rem] leading-5 text-[var(--text-main)] whitespace-pre overflow-x-auto">
              {item.localTab.content || ""}
            </pre>
          ) : (
            <EmptyState
              icon={<FileText className="w-7 h-7" />}
              title="Not present locally"
              description="This tab does not exist in your local workspace."
            />
          )
        ) : item.remoteTab ? (
          <pre className="p-4 font-mono text-[0.75rem] leading-5 text-[var(--text-main)] whitespace-pre overflow-x-auto">
            {item.remoteTab.content || ""}
          </pre>
        ) : (
          <EmptyState
            icon={<FileText className="w-7 h-7" />}
            title="Not present on cloud"
            description="This tab does not exist in the remote workspace snapshot."
          />
        )}
      </div>
    </div>
  );
};
