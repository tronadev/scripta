import React from "react";
import { Cloud, Download, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import type { SyncedWorkspaceFileInfo } from "../../services/workspaceSyncService";
import { EmptyState } from "../../../../shared/components/EmptyState";
import { formatDateTime } from "../../../../core/utils/dateUtils";
import { formatBytes } from "../../../../core/constants/previewLimits";
import {
  getDuplicateWorkspaceNames,
  getShortWorkspaceId,
} from "./remoteWorkspaceUtils";

interface RemoteWorkspaceListProps {
  currentProviderName: string;
  remoteFiles: SyncedWorkspaceFileInfo[];
  activeWorkspaceId?: string | null;
  isLoadingList: boolean;
  restoringFile: string | null;
  onRefresh: () => void;
  onRestore: (file: SyncedWorkspaceFileInfo) => void;
  onDelete: (file: SyncedWorkspaceFileInfo) => void;
}

export const RemoteWorkspaceList: React.FC<RemoteWorkspaceListProps> = ({
  currentProviderName,
  remoteFiles,
  activeWorkspaceId,
  isLoadingList,
  restoringFile,
  onRefresh,
  onRestore,
  onDelete,
}) => {
  const duplicateNames = getDuplicateWorkspaceNames(remoteFiles);

  return (
  <div className="space-y-3">
    <div className="flex items-center justify-between mb-2">
      <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider">
        Available Workspaces in {currentProviderName}
      </h3>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoadingList}
        title={`Refresh list from ${currentProviderName}`}
        className="flex items-center gap-1.5 text-[0.6875rem] text-[var(--accent)] hover:underline cursor-pointer disabled:opacity-60"
      >
        <RefreshCw
          className={`w-3 h-3 ${isLoadingList ? "animate-spin" : ""}`}
        />
        Refresh
      </button>
    </div>

    {remoteFiles.length === 0 ? (
      <EmptyState
        icon={<Cloud className="w-10 h-10 stroke-[1.25]" />}
        title={
          isLoadingList
            ? "Scanning remote storage..."
            : `No workspaces in ${currentProviderName} yet`
        }
        description="Upload a workspace from Sync Current to see it listed here."
      />
    ) : (
      <div className="divide-y divide-[var(--border-subtle)] pr-1">
        {remoteFiles.map((file) => {
          const isCurrent =
            Boolean(activeWorkspaceId) &&
            file.workspaceId === activeWorkspaceId;
          const isDuplicateName = duplicateNames.has(
            file.name.trim().toLowerCase(),
          );
          const shortId = getShortWorkspaceId(file.workspaceId);

          return (
          <div
            key={file.path}
            className="py-3 px-1 first:pt-1 last:pb-1 space-y-2.5 transition-colors"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="shrink-0"
                  title={
                    file.isEncrypted
                      ? file.schemaVersion === 2
                        ? "Encrypted Vault backup"
                        : "Encrypted backup"
                      : "Unencrypted backup"
                  }
                >
                  {file.isEncrypted ? (
                    <ShieldCheck className="w-4 h-4 text-[var(--status-success-text)]" />
                  ) : (
                    <Cloud className="w-4 h-4 text-[var(--text-muted)]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5 flex-wrap">
                    <span className="truncate">{file.name}</span>
                    {isCurrent && (
                      <span
                        style={{
                          backgroundColor: "var(--status-info-bg)",
                          borderColor: "var(--status-info-border)",
                          color: "var(--status-info-text)",
                        }}
                        className="text-[0.625rem] px-1.5 py-0.2 rounded border font-medium"
                      >
                        Current
                      </span>
                    )}
                    {isDuplicateName && (
                      <span
                        title={`Workspace ID: ${file.workspaceId}`}
                        className="text-[0.625rem] px-1.5 py-0.2 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono"
                      >
                        #{shortId}
                      </span>
                    )}
                    {file.isEncrypted && (
                      <span
                        style={{
                          backgroundColor: "var(--status-success-bg)",
                          borderColor: "var(--status-success-border)",
                          color: "var(--status-success-text)",
                        }}
                        className="text-[0.625rem] px-1.5 py-0.2 rounded border font-mono"
                      >
                        {file.schemaVersion === 2 ? "Vault" : "Encrypted"}
                      </span>
                    )}
                    {file.schemaVersion === 1 && (
                      <span
                        title="Legacy v1 backup — restoring automatically converts it to the latest workspace format"
                        style={{
                          backgroundColor: "var(--status-warning-bg)",
                          borderColor: "var(--status-warning-border)",
                          color: "var(--status-warning-text)",
                        }}
                        className="text-[0.625rem] px-1.5 py-0.2 rounded border font-mono"
                      >
                        v1 Legacy
                      </span>
                    )}
                  </div>
                  <div className="text-[0.6875rem] text-[var(--text-muted)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono mt-0.5">
                    {[
                      typeof file.tabCount === "number"
                        ? `${file.tabCount} ${file.tabCount === 1 ? "tab" : "tabs"}`
                        : null,
                      file.size
                        ? formatBytes(
                            file.size,
                            file.size >= 1024 * 1024 ? 2 : 1,
                          )
                        : null,
                      file.updatedAt ? formatDateTime(file.updatedAt) : null,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onRestore(file)}
                  disabled={restoringFile === file.path}
                  className="flex items-center justify-center gap-1.5 min-w-[5.25rem] px-2.5 py-1 bg-[var(--bg-control)] border border-[var(--border-color)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:bg-[var(--bg-tab-hover)] disabled:opacity-50 text-[var(--text-main)] text-xs font-medium rounded transition-colors cursor-pointer"
                  title={
                    isCurrent
                      ? `Pull cloud version and overwrite local "${file.name}" (a local snapshot is saved first)`
                      : `Restore "${file.name}" from ${currentProviderName}`
                  }
                >
                  {restoringFile === file.path ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isCurrent ? "Pull" : "Restore"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(file)}
                  title={`Delete from ${currentProviderName}`}
                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] rounded transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
          );
        })}
      </div>
    )}
  </div>
  );
};
