import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  HardDrive,
  RefreshCw,
  Trash2,
  CheckCircle2,
  CloudOff,
} from "lucide-react";
import {
  clearAllOptionalResources,
  clearResourceGroup,
  getStorageQuotaSummary,
  inspectResourceStorageSummary,
  preloadResourceGroup,
  type ResourceGroupId,
  type ResourceGroupStats,
  type ResourceProgress,
  type StorageQuotaSummary,
} from "../../services/resourceStorageService";
import { formatBytes } from "../../../../core/constants/previewLimits";
import { InlineBanner } from "../../../../shared/components/InlineBanner";

export const ResourcesTab: React.FC = () => {
  const [resources, setResources] = useState<ResourceGroupStats[]>([]);
  const [untrackedCacheBytes, setUntrackedCacheBytes] = useState(0);
  const [hasUntrackedOpaque, setHasUntrackedOpaque] = useState(false);
  const [quota, setQuota] = useState<StorageQuotaSummary>({
    usage: null,
    quota: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<ResourceGroupId | "all" | null>(null);
  const [preloadingMap, setPreloadingMap] = useState<
    Record<string, ResourceProgress | true>
  >({});
  const [banner, setBanner] = useState<{
    variant: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const refreshStats = useCallback(async () => {
    setIsLoading(true);
    try {
      const [summary, nextQuota] = await Promise.all([
        inspectResourceStorageSummary(),
        getStorageQuotaSummary(),
      ]);
      setResources(summary.groups);
      setUntrackedCacheBytes(summary.untrackedCacheBytes);
      setHasUntrackedOpaque(summary.hasUntrackedOpaque);
      setQuota(nextQuota);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;
    void Promise.all([
      inspectResourceStorageSummary(),
      getStorageQuotaSummary(),
    ])
      .then(([summary, nextQuota]) => {
        if (!isCancelled) {
          setResources(summary.groups);
          setUntrackedCacheBytes(summary.untrackedCacheBytes);
          setHasUntrackedOpaque(summary.hasUntrackedOpaque);
          setQuota(nextQuota);
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });
    return () => {
      isCancelled = true;
    };
  }, []);

  const handleClearGroup = async (item: ResourceGroupStats) => {
    setBusyId(item.id);
    setBanner(null);
    try {
      const removed = await clearResourceGroup(item.id);
      await refreshStats();
      setBanner({
        variant: "success",
        message:
          removed > 0
            ? `Cleared ${item.name} (${removed} cached ${removed === 1 ? "entry" : "entries"}).`
            : `${item.name} cache is already empty.`,
      });
    } catch (err) {
      setBanner({
        variant: "error",
        message:
          err instanceof Error ? err.message : "Failed to clear resource cache.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAllOptional = async () => {
    setBusyId("all");
    setBanner(null);
    try {
      const removed = await clearAllOptionalResources();
      await refreshStats();
      setBanner({
        variant: "success",
        message:
          removed > 0
            ? `Cleared ${removed} optional cached resource ${removed === 1 ? "entry" : "entries"}.`
            : "No optional cached resources found to clear.",
      });
    } catch (err) {
      setBanner({
        variant: "error",
        message:
          err instanceof Error
            ? err.message
            : "Failed to clear optional caches.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handlePreloadGroup = async (item: ResourceGroupStats) => {
    setPreloadingMap((prev) => ({ ...prev, [item.id]: true }));
    setBanner(null);
    try {
      await preloadResourceGroup(item.id, (progress) => {
        setPreloadingMap((prev) => ({ ...prev, [item.id]: progress }));
      });
      await refreshStats();
      setBanner({
        variant: "success",
        message: `${item.name} downloaded and cached for offline use.`,
      });
    } catch (err) {
      setBanner({
        variant: "error",
        message:
          err instanceof Error
            ? err.message
            : `Failed to download ${item.name}.`,
      });
    } finally {
      setPreloadingMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const isAnyPreloading = Object.keys(preloadingMap).length > 0;

  const hasAnyCached = resources.some((r) => r.status === "cached");
  const trackedCacheBytes = resources.reduce(
    (sum, r) => sum + r.estimatedBytes,
    0,
  );
  const otherStorageBytes =
    quota.usage !== null
      ? Math.max(0, quota.usage - trackedCacheBytes - untrackedCacheBytes)
      : null;
  const rawUsagePct =
    quota.usage !== null && quota.quota !== null && quota.quota > 0
      ? Math.min(100, (quota.usage / quota.quota) * 100)
      : null;
  const usagePctLabel =
    rawUsagePct === null
      ? null
      : rawUsagePct > 0 && rawUsagePct < 1
        ? "< 1%"
        : `${Math.round(rawUsagePct)}%`;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Storage Overview */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-2">
          <div>
            <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Browser Storage &amp; Optional Runtimes</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Manage cached runtimes and language packs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refreshStats()}
            disabled={isLoading || busyId !== null}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
        </div>

        <div className="p-3 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between text-[0.6875rem]">
            <span className="text-[var(--text-muted)]">
              Origin Storage Used
            </span>
            <span className="font-mono text-[var(--text-main)] font-medium">
              {quota.usage !== null ? formatBytes(quota.usage) : "Unavailable"}
              {quota.quota !== null ? ` / ${formatBytes(quota.quota)}` : ""}
              {usagePctLabel !== null ? ` (${usagePctLabel})` : ""}
            </span>
          </div>
          {rawUsagePct !== null && (
            <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface-elevated)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-all duration-300"
                style={{
                  width: rawUsagePct > 0 ? `${Math.max(rawUsagePct, 1)}%` : "0%",
                }}
              />
            </div>
          )}
          {quota.usage !== null && otherStorageBytes !== null && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.625rem] text-[var(--text-muted)]">
              <span>
                Tracked caches:{" "}
                <span className="font-mono text-[var(--text-main)]">
                  {formatBytes(trackedCacheBytes)}
                </span>
              </span>
              {(untrackedCacheBytes > 0 || hasUntrackedOpaque) && (
                <span>
                  Other caches:{" "}
                  <span className="font-mono text-[var(--text-main)]">
                    {formatBytes(untrackedCacheBytes)}
                    {hasUntrackedOpaque ? " + opaque" : ""}
                  </span>
                </span>
              )}
              <span>
                {untrackedCacheBytes > 0 || hasUntrackedOpaque
                  ? "IndexedDB & other: "
                  : "App & IndexedDB: "}
                <span className="font-mono text-[var(--text-main)]">
                  {formatBytes(otherStorageBytes)}
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      {banner && (
        <InlineBanner
          variant={banner.variant}
          compact
          message={banner.message}
          onDismiss={() => setBanner(null)}
        />
      )}

      {/* Resource Groups List */}
      <>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider">
            Cached Resource Groups
          </h4>
          <button
            type="button"
            onClick={() => void handleClearAllOptional()}
            disabled={!hasAnyCached || busyId !== null}
            style={
              hasAnyCached
                ? { color: "var(--status-danger-text)" }
                : undefined
            }
            className="text-[0.6875rem] text-[var(--text-muted)] hover:underline disabled:opacity-40 disabled:cursor-not-allowed disabled:no-underline cursor-pointer flex items-center gap-1"
            title={
              hasAnyCached
                ? "Clear all cached resource groups below"
                : "No cached resources to clear"
            }
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear All Cached</span>
          </button>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded bg-[var(--bg-app)]/60">
          {resources.map((item) => {
            const isBusy = busyId === item.id || busyId === "all";
            const isCached = item.status === "cached";

            return (
              <div
                key={item.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-[var(--text-main)]">
                      {item.name}
                    </span>

                    {isCached ? (
                      <span
                        style={{
                          backgroundColor: "var(--status-success-bg)",
                          borderColor: "var(--status-success-border)",
                          color: "var(--status-success-text)",
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-medium border"
                      >
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>Cached</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <CloudOff className="w-2.5 h-2.5" />
                        <span>Not Cached</span>
                      </span>
                    )}

                    {isCached && (
                      <span className="text-[0.625rem] font-mono text-[var(--text-muted)]">
                        {item.entryCount}{" "}
                        {item.entryCount === 1 ? "file" : "files"}
                        {item.estimatedBytes > 0
                          ? ` • ${formatBytes(item.estimatedBytes)}`
                          : item.hasOpaqueEntries
                            ? " • CDN opaque"
                            : ""}
                      </span>
                    )}
                  </div>

                  <p className="text-[0.6875rem] text-[var(--text-muted)] leading-snug">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isCached ? (
                    <button
                      type="button"
                      onClick={() => void handleClearGroup(item)}
                      disabled={isBusy}
                      style={{
                        borderColor: "var(--status-danger-border)",
                        color: "var(--status-danger-text)",
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded border text-[0.6875rem] hover:bg-[var(--status-danger-bg)] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      title={`Remove cached ${item.name}`}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  ) : item.canPreload ? (
                    (() => {
                      const preloadState = preloadingMap[item.id];
                      const isThisPreloading = preloadState !== undefined;
                      const progressLabel =
                        preloadState &&
                        typeof preloadState === "object" &&
                        preloadState.totalFiles > 0
                          ? `${preloadState.loadedFiles}/${preloadState.totalFiles}`
                          : null;
                      return (
                        <button
                          type="button"
                          onClick={() => void handlePreloadGroup(item)}
                          disabled={isAnyPreloading || busyId !== null}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] transition-colors disabled:opacity-50 cursor-pointer"
                          title={`Download ${item.name}${item.estimatedSizeLabel ? ` (${item.estimatedSizeLabel})` : ""} for offline use`}
                        >
                          {isThisPreloading ? (
                            <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
                          ) : (
                            <Download className="w-3 h-3 text-[var(--accent)]" />
                          )}
                          <span>
                            {isThisPreloading
                              ? progressLabel
                                ? `Loading ${progressLabel}...`
                                : "Loading..."
                              : item.estimatedSizeLabel
                                ? `Preload (${item.estimatedSizeLabel})`
                                : "Preload"}
                          </span>
                        </button>
                      );
                    })()
                  ) : (
                    <span className="text-[0.6875rem] text-[var(--text-muted)] italic px-1">
                      On-demand
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </>

      <InlineBanner
        variant="info"
        compact
        dismissible={false}
        message="Does not delete tabs, workspaces, or scripts. Removed items re-download online."
      />
    </div>
  );
};
