import React, { useState, useEffect, useCallback } from "react";
import {
  Download,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  ExternalLink,
} from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import {
  APP_CHANGELOG_URL,
  APP_NAME,
  APP_VERSION,
} from "../../../core/constants/app";
import { formatDateTime } from "../../../core/utils/dateUtils";
import {
  checkForUpdates,
  forceClearCacheAndReload,
  getCacheStorageInfo,
  type UpdateCheckResult,
} from "../services/updateService";

import { useUiStore } from "../../../app/store/uiStore";

interface AppUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [checking, setChecking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [cacheCount, setCacheCount] = useState<number>(0);
  const [cacheNames, setCacheNames] = useState<string[]>([]);

  const runCheck = useCallback(async () => {
    setChecking(true);
    try {
      const res = await checkForUpdates();
      setResult(res);
      const cacheInfo = await getCacheStorageInfo();
      setCacheCount(cacheInfo.count);
      setCacheNames(cacheInfo.names);
    } finally {
      setChecking(false);
    }
  }, []);

  const appUpdateRefreshToken = useUiStore((s) => s.appUpdateRefreshToken);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      void runCheck();
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, [isOpen, appUpdateRefreshToken, runCheck]);

  const handleForceUpdate = async () => {
    setClearing(true);
    await forceClearCacheAndReload();
  };

  const formattedBuildTime = formatDateTime(result?.buildTime, undefined, "");

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title="App Updates & Cache Control"
      icon={<RefreshCw className="w-5 h-5 text-[var(--accent)]" />}
      maxWidthClass="max-w-lg"
      containerHeightClass="h-auto max-h-[85vh]"
      footer={
        <div className="flex items-center justify-between gap-3 w-full">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void runCheck()}
              disabled={checking || clearing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-[var(--border-color)] text-xs text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checking ? "animate-spin text-[var(--accent)]" : ""}`}
              />
              <span>{checking ? "Checking..." : "Check Again"}</span>
            </button>

            <a
              href={APP_CHANGELOG_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors whitespace-nowrap"
            >
              <span>View Changelog</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-xs font-medium text-[var(--text-main)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="p-5 pb-6 space-y-5 bg-[var(--bg-editor)] overflow-y-auto">
        {/* Version Comparison Card */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.625rem] uppercase tracking-wider text-[var(--text-subtle)] font-semibold select-none">
              Version Status
            </span>
            {checking ? (
              <span className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Connecting to server...
              </span>
            ) : result?.hasUpdate ? (
              <span
                style={{
                  backgroundColor: "var(--status-success-bg)",
                  borderColor: "var(--status-success-border)",
                  color: "var(--status-success-text)",
                }}
                className="text-xs px-2 py-0.5 rounded-full border font-semibold flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                New Update Available
              </span>
            ) : result?.error ? (
              <span
                style={{
                  backgroundColor: "var(--status-warning-bg)",
                  borderColor: "var(--status-warning-border)",
                  color: "var(--status-warning-text)",
                }}
                className="text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1"
              >
                <AlertTriangle className="w-3 h-3" />
                Offline / Server Unreachable
              </span>
            ) : (
              <span
                style={{
                  backgroundColor: "var(--status-info-bg)",
                  borderColor: "var(--status-info-border)",
                  color: "var(--status-info-text)",
                }}
                className="text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1"
              >
                <CheckCircle2 className="w-3 h-3" />
                Up to Date
              </span>
            )}
          </div>

          <div className="rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] overflow-hidden">
            {/* Desktop (sm+): single row 2:2:3 */}
            <div className="hidden sm:flex">
              <div
                className="px-3 py-2.5 min-w-0 flex-1"
                style={formattedBuildTime ? { flex: 2 } : undefined}
              >
                <span className="text-[0.625rem] uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5 truncate">
                  Current Version
                </span>
                <span className="text-sm font-bold font-mono text-[var(--text-highlight)]">
                  v{APP_VERSION}
                </span>
              </div>

              <div
                className="px-3 py-2.5 min-w-0 flex-1 border-l border-[var(--border-subtle)]"
                style={formattedBuildTime ? { flex: 2 } : undefined}
              >
                <span className="text-[0.625rem] uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5 truncate">
                  Latest Release
                </span>
                <span
                  className={`text-sm font-bold font-mono ${
                    result?.hasUpdate
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-highlight)]"
                  }`}
                >
                  {result?.latestVersion ? `v${result.latestVersion}` : "---"}
                </span>
              </div>

              {formattedBuildTime && (
                <div
                  className="px-3 py-2.5 min-w-0 border-l border-[var(--border-subtle)]"
                  style={{ flex: 3 }}
                >
                  <span className="text-[0.625rem] uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5 truncate">
                    Server Build Time
                  </span>
                  <span
                    title={formattedBuildTime}
                    className="text-xs font-medium text-[var(--text-main)] block truncate"
                  >
                    {formattedBuildTime}
                  </span>
                </div>
              )}
            </div>

            {/* Mobile (<sm): 2 columns for versions, full-width row below for build time */}
            <div className="sm:hidden">
              <div className="flex">
                <div className="px-3 py-2.5 min-w-0 flex-1">
                  <span className="text-[0.625rem] uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5 truncate">
                    Current Version
                  </span>
                  <span className="text-sm font-bold font-mono text-[var(--text-highlight)]">
                    v{APP_VERSION}
                  </span>
                </div>

                <div className="px-3 py-2.5 min-w-0 flex-1 border-l border-[var(--border-subtle)]">
                  <span className="text-[0.625rem] uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5 truncate">
                    Latest Release
                  </span>
                  <span
                    className={`text-sm font-bold font-mono ${
                      result?.hasUpdate
                        ? "text-[var(--accent)]"
                        : "text-[var(--text-highlight)]"
                    }`}
                  >
                    {result?.latestVersion ? `v${result.latestVersion}` : "---"}
                  </span>
                </div>
              </div>

              {formattedBuildTime && (
                <div className="px-3 py-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <span className="text-[0.625rem] uppercase font-semibold tracking-wider text-[var(--text-muted)] shrink-0">
                    Server Build Time
                  </span>
                  <span
                    title={formattedBuildTime}
                    className="text-xs font-medium text-[var(--text-main)] truncate"
                  >
                    {formattedBuildTime}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Update Action Prompt if update available */}
        {result?.hasUpdate && (
          <div className="p-3 rounded-md border border-[var(--status-success-border)] bg-[var(--status-success-bg)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-[var(--text-highlight)]">
                Version {result.latestVersion} is ready to install
              </h4>
              <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5">
                Download the latest bundle and reload {APP_NAME}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleForceUpdate()}
              disabled={clearing}
              className="px-3 py-1.5 rounded-sm bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold text-xs shrink-0 whitespace-nowrap flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <span>{clearing ? "Updating..." : "Update Now"}</span>
            </button>
          </div>
        )}

        {/* Cache Storage Diagnosis & Force Purge */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.625rem] uppercase tracking-wider text-[var(--text-subtle)] font-semibold select-none">
              Offline Cache Storage
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {cacheCount} active {cacheCount === 1 ? "bucket" : "buckets"}
            </span>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Clears all Service Worker asset caches and cached language runtimes
            if the app appears stuck on a stale build.
          </p>

          {cacheNames.length > 0 && (
            <div className="p-2 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] max-h-28 overflow-y-auto space-y-1">
              {cacheNames.map((name) => (
                <div
                  key={name}
                  className="text-[0.6875rem] font-mono text-[var(--text-muted)] truncate flex items-center gap-1.5"
                >
                  <Cpu className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                  <span className="truncate">{name}</span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[0.6875rem] text-[var(--text-muted)] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>Preserves files & workspaces in IndexedDB</span>
            </span>
            <button
              type="button"
              onClick={() => void handleForceUpdate()}
              disabled={clearing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-[var(--status-danger-border)] text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{clearing ? "Clearing..." : "Purge Cache & Reload"}</span>
            </button>
          </div>
        </div>
      </div>
    </ModalWrapper>
  );
};
