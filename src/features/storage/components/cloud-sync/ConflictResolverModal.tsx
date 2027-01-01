import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GitMerge, RefreshCw, Sparkles, AlertTriangle } from "lucide-react";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";
import { Z_INDEX } from "../../../../core/constants/zIndex";
import { EmptyState } from "../../../../shared/components/EmptyState";
import { InlineBanner } from "../../../../shared/components/InlineBanner";
import { ModalWrapper } from "../../../../shared/components/ModalWrapper";
import {
  isCloudStorageError,
  type CloudProviderDescriptor,
} from "../../types/storage.types";
import {
  analyzeWorkspaceConflicts,
  buildMergedWorkspaceContent,
  type TabConflictItem,
  type TabConflictKind,
  type TabConflictResolution,
  type WorkspaceConflictAnalysis,
} from "../../engine/tabConflictAnalyzer";
import { computeLineDiff } from "../../engine/lineDiff";
import {
  workspaceSyncService,
  type ConflictComparisonSnapshot,
  type UploadWorkspaceResult,
} from "../../services/workspaceSyncService";
import { ConflictDiffViewer } from "./ConflictDiffViewer";

const KIND_BADGE: Record<
  TabConflictKind,
  { label: string; tone: "danger" | "warning" | "info" | "success" | "neutral" }
> = {
  unchanged: { label: "Unchanged", tone: "neutral" },
  "both-modified": { label: "Both edited", tone: "danger" },
  "local-modified-remote-deleted": {
    label: "Edited / Del",
    tone: "danger",
  },
  "remote-modified-local-deleted": {
    label: "Del / Edited",
    tone: "danger",
  },
  "local-only": { label: "Local only", tone: "warning" },
  "remote-only": { label: "Remote only", tone: "warning" },
  "local-modified": { label: "Local edited", tone: "info" },
  "remote-modified": { label: "Remote edited", tone: "info" },
  "local-added": { label: "Local added", tone: "success" },
  "remote-added": { label: "Remote added", tone: "success" },
  "local-deleted": { label: "Local deleted", tone: "info" },
  "remote-deleted": { label: "Remote deleted", tone: "info" },
};

const TONE_STYLES: Record<
  "danger" | "warning" | "info" | "success" | "neutral",
  React.CSSProperties
> = {
  danger: {
    backgroundColor: "var(--status-danger-bg)",
    borderColor: "var(--status-danger-border)",
    color: "var(--status-danger-text)",
  },
  warning: {
    backgroundColor: "var(--status-warning-bg)",
    borderColor: "var(--status-warning-border)",
    color: "var(--status-warning-text)",
  },
  info: {
    backgroundColor: "var(--status-info-bg)",
    borderColor: "var(--status-info-border)",
    color: "var(--status-info-text)",
  },
  success: {
    backgroundColor: "var(--status-success-bg)",
    borderColor: "var(--status-success-border)",
    color: "var(--status-success-text)",
  },
  neutral: {
    backgroundColor: "var(--bg-app)",
    borderColor: "var(--border-subtle)",
    color: "var(--text-muted)",
  },
};

function getResolutionLabel(
  resolution: TabConflictResolution,
  item: TabConflictItem,
): string {
  switch (resolution) {
    case "keep-local":
      return "Local";
    case "keep-remote":
      return "Remote";
    case "clone-remote":
      return "Clone";
    case "delete":
      return !item.localTab && item.remoteTab ? "Delete Remote" : "Delete";
  }
}

interface ConflictResolverModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider: CloudProviderDescriptor;
  workspace: WorkspaceSession;
  remotePath?: string;
  onResolved: (result: UploadWorkspaceResult, mergedTabCount: number) => void;
}

export const ConflictResolverModal: React.FC<ConflictResolverModalProps> = ({
  isOpen,
  onClose,
  provider,
  workspace,
  remotePath,
  onResolved,
}) => {
  const [snapshot, setSnapshot] = useState<ConflictComparisonSnapshot | null>(
    null,
  );
  const [analysis, setAnalysis] = useState<WorkspaceConflictAnalysis | null>(
    null,
  );
  const [resolutions, setResolutions] = useState<
    Record<string, TabConflictResolution>
  >({});
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [isLoading, setIsLoading] = useState(isOpen);
  const [isApplying, setIsApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isStaleConflict, setIsStaleConflict] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const loadGenRef = useRef(0);
  const workspaceRef = useRef(workspace);
  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  const handleReloadRemote = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setIsStaleConflict(false);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const gen = ++loadGenRef.current;

    const run = async () => {
      try {
        const snap = await workspaceSyncService.fetchRemoteWorkspaceForConflict(
          provider.adapter,
          workspaceRef.current,
          remotePath,
        );
        if (loadGenRef.current !== gen) return;

        const result = await analyzeWorkspaceConflicts(
          snap.localContent.tabs,
          snap.remoteContent.tabs,
          snap.baseTabHashes,
        );
        if (loadGenRef.current !== gen) return;

        const initialResolutions: Record<string, TabConflictResolution> = {};
        for (const item of result.items) {
          initialResolutions[item.tabId] = item.defaultResolution;
        }

        const firstVisible =
          result.items.find((i) => i.isConflict) ??
          result.items.find((i) => i.kind !== "unchanged") ??
          result.items[0] ??
          null;

        setSnapshot(snap);
        setAnalysis(result);
        setResolutions(initialResolutions);
        setSelectedTabId(firstVisible?.tabId ?? null);
      } catch (err: unknown) {
        if (loadGenRef.current !== gen) return;
        setError(
          err instanceof Error
            ? err.message
            : `Failed to load remote workspace from ${provider.name}.`,
        );
      } finally {
        if (loadGenRef.current === gen) {
          setIsLoading(false);
        }
      }
    };

    void run();
    return () => {
      loadGenRef.current += 1;
    };
  }, [isOpen, reloadNonce, provider.adapter, provider.name, workspace.id, remotePath]);

  const conflictItems = useMemo(
    () => analysis?.items.filter((i) => i.isConflict) ?? [],
    [analysis],
  );
  const autoMergedItems = useMemo(
    () =>
      analysis?.items.filter((i) => !i.isConflict && i.kind !== "unchanged") ??
      [],
    [analysis],
  );
  const unchangedItems = useMemo(
    () => analysis?.items.filter((i) => i.kind === "unchanged") ?? [],
    [analysis],
  );

  const selectedItem = useMemo(() => {
    if (!analysis) return null;
    return (
      analysis.items.find((i) => i.tabId === selectedTabId) ??
      conflictItems[0] ??
      autoMergedItems[0] ??
      unchangedItems[0] ??
      null
    );
  }, [analysis, selectedTabId, conflictItems, autoMergedItems, unchangedItems]);

  const lineStatsById = useMemo(() => {
    const map = new Map<string, { added: number; removed: number }>();
    if (!analysis) return map;
    for (const item of analysis.items) {
      if (
        item.localTab &&
        item.remoteTab &&
        item.contentDiffers &&
        !item.localTab.imageDataUrl &&
        !item.remoteTab.imageDataUrl
      ) {
        const diff = computeLineDiff(
          item.localTab.content,
          item.remoteTab.content,
        );
        if (!diff.tooLarge) {
          map.set(item.tabId, {
            added: diff.addedCount,
            removed: diff.removedCount,
          });
        }
      }
    }
    return map;
  }, [analysis]);

  const summary = useMemo(() => {
    let keepLocal = 0;
    let keepRemote = 0;
    let cloned = 0;
    let deleted = 0;
    let totalTabs = 0;
    for (const item of analysis?.items ?? []) {
      const choice = resolutions[item.tabId] ?? item.defaultResolution;
      if (choice === "delete") {
        deleted++;
      } else if (choice === "keep-local") {
        keepLocal++;
        totalTabs++;
      } else if (choice === "keep-remote") {
        keepRemote++;
        totalTabs++;
      } else if (choice === "clone-remote") {
        cloned++;
        totalTabs += (item.localTab ? 1 : 0) + (item.remoteTab ? 1 : 0);
      }
    }
    return { keepLocal, keepRemote, cloned, deleted, totalTabs };
  }, [analysis, resolutions]);

  const setItemResolution = useCallback(
    (tabId: string, resolution: TabConflictResolution) => {
      setResolutions((prev) => ({ ...prev, [tabId]: resolution }));
    },
    [],
  );

  const applyBulkAllLocal = useCallback(() => {
    if (!analysis) return;
    const next: Record<string, TabConflictResolution> = {};
    for (const item of analysis.items) {
      next[item.tabId] = item.localTab ? "keep-local" : "delete";
    }
    setResolutions(next);
  }, [analysis]);

  const applyBulkAllRemote = useCallback(() => {
    if (!analysis) return;
    const next: Record<string, TabConflictResolution> = {};
    for (const item of analysis.items) {
      next[item.tabId] = item.remoteTab ? "keep-remote" : "delete";
    }
    setResolutions(next);
  }, [analysis]);

  const applySmartDefaults = useCallback(() => {
    if (!analysis) return;
    const next: Record<string, TabConflictResolution> = {};
    for (const item of analysis.items) {
      next[item.tabId] = item.defaultResolution;
    }
    setResolutions(next);
  }, [analysis]);

  const handleApplyAndPush = useCallback(async () => {
    if (!snapshot || !analysis) return;
    setIsApplying(true);
    setError(null);
    setIsStaleConflict(false);

    try {
      const mergedContent = buildMergedWorkspaceContent({
        analysis,
        resolutions,
        localDescription: snapshot.localContent.description,
        localTabGroups: snapshot.localContent.tabGroups,
        remoteTabGroups: snapshot.remoteContent.tabGroups,
        localActiveTabId: snapshot.localContent.activeTabId,
        remoteActiveTabId: snapshot.remoteContent.activeTabId,
      });

      const result = await workspaceSyncService.resolveWorkspaceConflict(
        provider.adapter,
        workspace,
        {
          mergedContent,
          fetchedRemoteRev: snapshot.fetchedRemoteRev,
        },
      );

      onResolved(result, mergedContent.tabs.length);
    } catch (err: unknown) {
      if (isCloudStorageError(err) && err.code === "CONFLICT") {
        setIsStaleConflict(true);
        setError(
          `Another device updated "${workspace.name}" on ${provider.name} while you were reviewing. Click Reload Remote to merge against the latest version (your local workspace was not modified).`,
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : `Failed to push merged workspace to ${provider.name}.`,
        );
      }
    } finally {
      setIsApplying(false);
    }
  }, [snapshot, analysis, resolutions, provider, workspace, onResolved]);

  const renderGroup = (
    title: string,
    items: TabConflictItem[],
    emptyHint?: string,
  ) => {
    if (items.length === 0) {
      if (!emptyHint) return null;
      return (
        <div className="px-3 py-2 text-[0.6875rem] text-[var(--text-subtle)] italic">
          {emptyHint}
        </div>
      );
    }
    return (
      <div className="space-y-1">
        <div className="px-2.5 pt-2 pb-1 text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)] select-none flex items-center justify-between">
          <span>{title}</span>
          <span className="font-mono">{items.length}</span>
        </div>
        {items.map((item) => {
          const isSelected = selectedItem?.tabId === item.tabId;
          const badge = KIND_BADGE[item.kind];
          const chosen = resolutions[item.tabId] ?? item.defaultResolution;
          const stats = lineStatsById.get(item.tabId);
          const nameLabel =
            item.localTab && item.remoteTab && item.metadataDiff.renamed
              ? `${item.localTab.name} ↔ ${item.remoteTab.name}`
              : (item.localTab?.name ?? item.remoteTab?.name ?? item.tabId);

          return (
            <div
              key={item.tabId}
              onClick={() => setSelectedTabId(item.tabId)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedTabId(item.tabId);
                }
              }}
              className={`px-2.5 py-2 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                isSelected
                  ? "bg-[var(--bg-tab-hover)] border-[var(--accent)]"
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:bg-[var(--bg-tab-hover)]/60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-main)] truncate min-w-0">
                  {nameLabel}
                </span>
                <span
                  style={TONE_STYLES[badge.tone]}
                  className="text-[0.6rem] px-1.5 py-0.5 rounded-full border font-medium shrink-0"
                >
                  {badge.label}
                </span>
              </div>

              {stats && (
                <div className="flex items-center gap-2 text-[0.625rem] font-mono">
                  <span style={{ color: "var(--status-success-text)" }}>
                    +{stats.added}
                  </span>
                  <span style={{ color: "var(--status-danger-text)" }}>
                    -{stats.removed}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap gap-1">
                {item.availableResolutions.map((resOpt) => {
                  const active = chosen === resOpt;
                  const isDelete = resOpt === "delete";
                  return (
                    <button
                      key={resOpt}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setItemResolution(item.tabId, resOpt);
                      }}
                      aria-pressed={active}
                      style={
                        active && isDelete
                          ? {
                              backgroundColor: "var(--status-danger-bg)",
                              borderColor: "var(--status-danger-border)",
                              color: "var(--status-danger-text)",
                            }
                          : undefined
                      }
                      className={`px-2 py-0.5 rounded border text-[0.625rem] font-medium transition-colors cursor-pointer ${
                        active
                          ? isDelete
                            ? ""
                            : "bg-[var(--accent)] border-[var(--accent)] text-[var(--text-on-accent)]"
                          : "bg-[var(--bg-app)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-control)]"
                      }`}
                    >
                      {getResolutionLabel(resOpt, item)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={isApplying ? () => {} : onClose}
      zIndex={Z_INDEX.MODAL_SECONDARY}
      maxWidthClass="max-w-5xl"
      containerHeightClass="h-[85vh] max-h-[820px]"
      icon={<GitMerge className="w-5 h-5" />}
      title={`Resolve Conflicts — ${workspace.name}`}
      subtitle={`Compare local tabs with ${provider.name} and choose how to merge each file.`}
      badge={
        analysis && (
          <span
            style={
              analysis.mode === "3-way"
                ? TONE_STYLES.success
                : TONE_STYLES.info
            }
            className="text-[0.625rem] px-2 py-0.5 rounded-full border font-semibold"
          >
            {analysis.mode === "3-way" ? "3-Way Merge" : "2-Way Compare"}
          </span>
        )
      }
      footer={
        <>
          <div className="text-[0.6875rem] text-[var(--text-muted)] truncate min-w-0">
            {analysis ? (
              <span>
                Result:{" "}
                <strong className="text-[var(--text-main)]">
                  {summary.totalTabs} {summary.totalTabs === 1 ? "tab" : "tabs"}
                </strong>{" "}
                ({summary.keepLocal} local · {summary.keepRemote} remote ·{" "}
                {summary.cloned} cloned · {summary.deleted} deleted) — safety
                snapshot saved automatically.
              </span>
            ) : (
              <span>Safety snapshot saved automatically before applying.</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isApplying}
              className="px-3.5 py-1.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)] font-medium transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleApplyAndPush()}
              disabled={isLoading || isApplying || !analysis || !snapshot}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-sm bg-[var(--accent)] hover:opacity-90 text-[var(--text-on-accent)] font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isApplying ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <GitMerge className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isApplying
                  ? "Applying..."
                  : `Apply & Push to ${provider.name}`}
              </span>
            </button>
          </div>
        </>
      }
    >
      {/* Error Banner */}
      {error && (
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
          <InlineBanner
            message={error}
            variant={isStaleConflict ? "warning" : "error"}
            onDismiss={() => setError(null)}
            action={
              <button
                type="button"
                onClick={handleReloadRemote}
                disabled={isLoading || isApplying}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] font-medium text-[var(--text-main)] cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reload Remote</span>
              </button>
            }
          />
        </div>
      )}

      {/* Toolbar */}
      {analysis && (
        <div className="px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="flex items-center gap-2 text-[0.6875rem] text-[var(--text-muted)]">
            <span style={{ color: "var(--status-danger-text)" }}>
              {analysis.conflictCount}{" "}
              {analysis.conflictCount === 1 ? "conflict" : "conflicts"}
            </span>
            <span>·</span>
            <span>{analysis.autoMergeCount} auto-merged</span>
            <span>·</span>
            <span>{analysis.unchangedCount} unchanged</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={applyBulkAllLocal}
              className="px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] font-medium text-[var(--text-main)] cursor-pointer"
            >
              All Local
            </button>
            <button
              type="button"
              onClick={applyBulkAllRemote}
              className="px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] font-medium text-[var(--text-main)] cursor-pointer"
            >
              All Remote
            </button>
            {analysis.mode === "3-way" && (
              <button
                type="button"
                onClick={applySmartDefaults}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] font-medium text-[var(--text-main)] cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-[var(--accent)]" />
                <span>Smart Defaults</span>
              </button>
            )}
            <label className="inline-flex items-center gap-1.5 text-[0.6875rem] text-[var(--text-muted)] cursor-pointer select-none ml-1">
              <input
                type="checkbox"
                checked={showUnchanged}
                onChange={(e) => setShowUnchanged(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Show unchanged ({analysis.unchangedCount})</span>
            </label>
          </div>
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div
          role="status"
          className="flex-1 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)] min-h-[16rem]"
        >
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Loading remote workspace from {provider.name}...</span>
        </div>
      ) : !analysis ? (
        <div className="flex-1 min-h-[16rem]">
          <EmptyState
            icon={<AlertTriangle className="w-7 h-7" />}
            tone="warning"
            title="Could not load remote workspace"
            description="Check your connection or reload to compare local and remote tabs."
            actions={
              <button
                type="button"
                onClick={handleReloadRemote}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            }
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Tab List */}
          <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] bg-[var(--bg-app)]/50 p-2 overflow-y-auto space-y-2 max-h-56 md:max-h-none shrink-0">
            {renderGroup(
              "Conflicts",
              conflictItems,
              analysis.mode === "3-way"
                ? "No true conflicts — auto-merged changes are ready below."
                : undefined,
            )}
            {renderGroup("Auto-merged", autoMergedItems)}
            {showUnchanged && renderGroup("Unchanged", unchangedItems)}
          </aside>

          {/* Right Diff Viewer */}
          <div className="flex-1 min-w-0 min-h-0 bg-[var(--bg-modal-pane)]">
            {selectedItem ? (
              <ConflictDiffViewer
                key={selectedItem.tabId}
                item={selectedItem}
              />
            ) : (
              <EmptyState
                icon={<GitMerge className="w-7 h-7" />}
                title="Select a file to inspect"
                description="Pick any tab on the left to compare local and remote content."
              />
            )}
          </div>
        </div>
      )}
    </ModalWrapper>
  );
};
