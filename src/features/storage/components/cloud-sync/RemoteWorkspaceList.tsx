import React from "react";
import { Cloud, Download, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import type { SyncedWorkspaceFileInfo } from "../../services/workspaceSyncService";
import { EmptyState } from "../../../../shared/components/EmptyState";
import { formatDateTime } from "../../../../core/utils/dateUtils";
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
      <span className="text-xs font-medium text-[var(--text-muted)]">
        Available Workspaces in {currentProviderName}
      </span>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isLoadingList}
        className="flex items-center gap-1.5 text-[0.6875rem] text-[var(--accent)] hover:underline cursor-pointer"
      >
        <RefreshCw
          className={`w-3 h-3 ${isLoadingList ? "animate-spin" : ""}`}
        />
        Refresh List
      </button>
    </div>

    {remoteFiles.length === 0 ? (
      <EmptyState
        icon={<Cloud className="w-10 h-10 stroke-[1.25]" />}
        title={
          isLoadingList
            ? "Scanning remote storage..."
            : `No workspaces found in ${currentProviderName}`
        }
        description="Upload a workspace from the Sync tab to see it listed here."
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
                <div className="shrink-0">
                  {file.isEncrypted ? (
                    <ShieldCheck className="w-4 h-4 text-[var(--status-success-text)]" />
                  ) : (
                    <Cloud className="w-4 h-4 text-[var(--accent-blue)]" />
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
                      <span className="text-[0.625rem] px-1.5 py-0.2 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                        v1 Legacy
                      </span>
                    )}
                    {typeof file.tabCount === "number" && (
                      <span className="text-[0.625rem] px-1.5 py-0.2 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                        {file.tabCount} {file.tabCount === 1 ? "tab" : "tabs"}
                      </span>
                    )}
                    {file.size ? (
                      <span className="text-[0.625rem] px-1.5 py-0.2 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
                        {(file.size / 1024).toFixed(1)} KB
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[0.625rem] text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono mt-0.5">
                    <span>{file.isEncrypted ? "Encrypted" : "Raw"}</span>
                    {file.updatedAt && (
                      <span>• {formatDateTime(file.updatedAt)}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onRestore(file)}
                  disabled={restoringFile === file.path}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--accent)] hover:opacity-90 disabled:opacity-50 text-[var(--text-on-accent)] text-xs font-semibold rounded-lg transition-opacity cursor-pointer shadow-xs"
                  title="Restore workspace"
                >
                  {restoringFile === file.path ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Restore</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(file)}
                  title="Delete from cloud"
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
