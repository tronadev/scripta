import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Cloud,
  CloudOff,
  Download,
  History,
  Lock,
  LockOpen,
  RefreshCw,
  ShieldCheck,
  Upload,
  UploadCloud,
} from "lucide-react";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";
import type { LocalWorkspaceSnapshot } from "../../../../core/persistence/types";
import { formatDateTime } from "../../../../core/utils/dateUtils";
import type {
  CloudProviderDescriptor,
  StorageProviderId,
} from "../../types/storage.types";
import type { ComputedSyncStatus } from "../../engine/workspaceSyncEngine";
import { EmptyState } from "../../../../shared/components/EmptyState";
import { ToggleSwitch } from "../../../../shared/components/ToggleSwitch";
import { SettingSelect } from "../../../../shared/components/SettingSelect";

const AUTO_SYNC_INTERVAL_OPTIONS = [
  { value: 30, label: "Every 30 seconds" },
  { value: 60, label: "Every 1 minute" },
  { value: 120, label: "Every 2 minutes" },
  { value: 300, label: "Every 5 minutes" },
];

interface SyncUploadPanelProps {
  provider: CloudProviderDescriptor;
  isCurrentProviderConnected: boolean;
  activeWorkspace?: WorkspaceSession;
  isWorkspaceLocked: boolean;
  workspaceSyncState: ComputedSyncStatus;
  isUploading: boolean;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: number;
  autoSyncProviderId: string | null;
  localSnapshots: LocalWorkspaceSnapshot[];
  onToggleAutoSync: (enabled: boolean) => void;
  onChangeAutoSyncInterval: (intervalSec: number) => void;
  onUpload: (forceOverwrite?: boolean) => void;
  onPullRemote: () => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onOpenSettings: () => void;
  onStartOAuth?: () => void;
  onOpenWorkspaceInfo: () => void;
}

export const SyncUploadPanel: React.FC<SyncUploadPanelProps> = ({
  provider,
  isCurrentProviderConnected,
  activeWorkspace,
  isWorkspaceLocked,
  workspaceSyncState,
  isUploading,
  autoSyncEnabled,
  autoSyncIntervalSec,
  autoSyncProviderId,
  localSnapshots,
  onToggleAutoSync,
  onChangeAutoSyncInterval,
  onUpload,
  onPullRemote,
  onRestoreSnapshot,
  onOpenSettings,
  onStartOAuth,
  onOpenWorkspaceInfo,
}) => {
  if (!isCurrentProviderConnected) {
    return (
      <EmptyState
        icon={<Cloud className="w-10 h-10 stroke-[1.25]" />}
        title={`${provider.name} is not connected`}
        description={provider.shortDescription}
        actions={
          provider.capabilities.supportsOAuthCallback && onStartOAuth ? (
            <button
              type="button"
              onClick={onStartOAuth}
              className="px-4 py-1.5 bg-[var(--accent-blue)] hover:brightness-110 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-all cursor-pointer"
            >
              Connect {provider.name}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-1.5 bg-[var(--accent)] hover:opacity-90 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-opacity cursor-pointer"
            >
              Configure {provider.name} Credentials
            </button>
          )
        }
      />
    );
  }

  const isEncrypted = Boolean(activeWorkspace?.vault);
  const tabCount = activeWorkspace
    ? activeWorkspace.vault
      ? (activeWorkspace.tabCount ?? activeWorkspace.tabs.length)
      : activeWorkspace.tabs.length
    : 0;
  const isAutoSyncOnThisProvider =
    autoSyncEnabled && autoSyncProviderId === (provider.id as StorageProviderId);

  return (
    <div className="space-y-5 pt-1">
      {/* Active Workspace Status Banner */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="space-y-1 min-w-0">
          <div className="text-[0.6875rem] font-medium tracking-wide uppercase text-[var(--text-muted)]">
            Active Workspace
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-base font-semibold text-[var(--text-main)] truncate">
              {activeWorkspace?.name || "Workspace"}
            </span>
            <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
              {tabCount} {tabCount === 1 ? "tab" : "tabs"}
            </span>
            {isEncrypted && (
              <span
                style={{
                  backgroundColor: isWorkspaceLocked
                    ? "var(--status-warning-bg)"
                    : "var(--status-success-bg)",
                  borderColor: isWorkspaceLocked
                    ? "var(--status-warning-border)"
                    : "var(--status-success-border)",
                  color: isWorkspaceLocked
                    ? "var(--status-warning-text)"
                    : "var(--status-success-text)",
                }}
                className="inline-flex items-center gap-1 text-[0.625rem] px-2 py-0.5 rounded-full border font-medium"
              >
                {isWorkspaceLocked ? (
                  <Lock className="w-3 h-3" />
                ) : (
                  <LockOpen className="w-3 h-3" />
                )}
                <span>{isWorkspaceLocked ? "Vault Locked" : "Vault"}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {workspaceSyncState.description}
          </p>
        </div>

        <div className="shrink-0 pt-0.5">
          <StatusBadge status={workspaceSyncState} />
        </div>
      </div>

      {/* Conflict Resolution Banner */}
      {workspaceSyncState.state === "conflict" && (
        <div
          style={{
            backgroundColor: "var(--status-warning-bg)",
            borderColor: "var(--status-warning-border)",
          }}
          className="p-3.5 rounded-lg border space-y-2.5"
        >
          <div
            style={{ color: "var(--status-warning-text)" }}
            className="text-xs font-semibold flex items-center gap-1.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Sync Conflict Detected — Auto-Sync Paused</span>
          </div>
          <p className="text-[0.6875rem] text-[var(--text-main)] leading-relaxed">
            This workspace was modified both locally and on {provider.name}.
            Choose which version to keep (a local safety snapshot is saved
            automatically before overwriting).
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={onPullRemote}
              disabled={isUploading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Pull Cloud Version</span>
            </button>
            <button
              type="button"
              onClick={() => onUpload(true)}
              disabled={isUploading || isWorkspaceLocked}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] text-xs font-medium hover:bg-[var(--bg-tab-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Force Push Local</span>
            </button>
          </div>
        </div>
      )}

      {/* Vault Encryption Summary */}
      <div className="flex items-center justify-between gap-3 py-2 border-b border-[var(--border-subtle)]">
        <div className="flex items-start gap-2.5 min-w-0">
          {isEncrypted ? (
            <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          ) : (
            <Lock className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--text-main)]">
              {isEncrypted
                ? "Encrypted Workspace (Zero-Knowledge Vault)"
                : "Standard Workspace (Unencrypted)"}
            </div>
            <div className="text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
              {isEncrypted
                ? isWorkspaceLocked
                  ? "Unlock this workspace to sync encrypted updates to cloud."
                  : "Synced automatically with your unlocked session key (AES-256-GCM)."
                : "Enable Vault encryption inside Workspace Information to protect both IndexedDB and cloud backups."}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenWorkspaceInfo}
          className="px-2.5 py-1 rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] shrink-0 cursor-pointer"
        >
          Manage
        </button>
      </div>

      {/* Periodic Auto-Sync Settings */}
      <div className="space-y-1 pb-2 border-b border-[var(--border-subtle)]">
        <ToggleSwitch
          label={`Auto-Sync with ${provider.name}`}
          description="Periodically pushes dirty edits in the background using conflict-safe checks."
          checked={isAutoSyncOnThisProvider}
          onChange={onToggleAutoSync}
        />
        {isAutoSyncOnThisProvider && (
          <div className="pl-1 pt-1">
            <SettingSelect<number>
              label="Sync Interval"
              value={autoSyncIntervalSec}
              options={AUTO_SYNC_INTERVAL_OPTIONS}
              onChange={onChangeAutoSyncInterval}
            />
          </div>
        )}
      </div>

      {/* Manual Sync Action */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onUpload(false)}
          disabled={isUploading || isWorkspaceLocked}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-[var(--accent)] hover:opacity-90 disabled:opacity-50 text-[var(--text-on-accent)] rounded-lg text-xs font-semibold transition-opacity cursor-pointer shadow-xs"
        >
          {isUploading ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span>
            {isUploading
              ? "Syncing to Cloud..."
              : isWorkspaceLocked
                ? "Unlock Workspace to Sync"
                : workspaceSyncState.state === "new"
                  ? `Upload "${activeWorkspace?.name}" to ${provider.name}`
                  : `Sync "${activeWorkspace?.name}" to ${provider.name}`}
          </span>
        </button>
      </div>

      {/* Local Safety Snapshots */}
      {localSnapshots.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <History className="w-3.5 h-3.5" />
            <span>Local Safety Snapshots ({localSnapshots.length})</span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
            {localSnapshots.slice(0, 3).map((snap) => (
              <div
                key={snap.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[0.6875rem]"
              >
                <div className="min-w-0">
                  <div className="text-[var(--text-main)] font-medium truncate">
                    {formatDateTime(snap.createdAt)}
                  </div>
                  <div className="text-[var(--text-muted)] font-mono text-[0.625rem]">
                    {snap.tabCount} {snap.tabCount === 1 ? "tab" : "tabs"} •{" "}
                    {snap.reason}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRestoreSnapshot(snap.id)}
                  className="px-2 py-1 rounded border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)] shrink-0 cursor-pointer"
                >
                  Undo
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const StatusBadge: React.FC<{ status: ComputedSyncStatus }> = ({ status }) => {
  if (status.state === "not-connected") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-app)] border border-[var(--border-color)] text-[var(--text-muted)] text-xs font-medium">
        <CloudOff className="w-3.5 h-3.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.state === "new" || status.state === "remote-ahead") {
    return (
      <span
        style={{
          backgroundColor: "var(--status-info-bg)",
          borderColor: "var(--status-info-border)",
          color: "var(--status-info-text)",
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
      >
        <UploadCloud className="w-3.5 h-3.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.state === "modified") {
    return (
      <span
        style={{
          backgroundColor: "var(--status-warning-bg)",
          borderColor: "var(--status-warning-border)",
          color: "var(--status-warning-text)",
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
      >
        <AlertCircle className="w-3.5 h-3.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  if (status.state === "conflict") {
    return (
      <span
        style={{
          backgroundColor: "var(--status-danger-bg)",
          borderColor: "var(--status-danger-border)",
          color: "var(--status-danger-text)",
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
      >
        <AlertTriangle className="w-3.5 h-3.5" />
        <span>{status.label}</span>
      </span>
    );
  }
  return (
    <span
      style={{
        backgroundColor: "var(--status-success-bg)",
        borderColor: "var(--status-success-border)",
        color: "var(--status-success-text)",
      }}
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
    >
      <CheckCircle className="w-3.5 h-3.5" />
      <span>{status.label}</span>
    </span>
  );
};
