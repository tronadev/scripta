import React from "react";
import {
  AlertCircle,
  CheckCircle,
  Cloud,
  CloudOff,
  Lock,
  RefreshCw,
  Unlock,
  Upload,
  UploadCloud,
} from "lucide-react";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";
import type { StorageProviderId } from "../../types/storage.types";
import { EmptyState } from "../../../../shared/components/EmptyState";
import { InlineBanner } from "../../../../shared/components/InlineBanner";

export interface WorkspaceSyncStatus {
  state: "not-connected" | "new" | "modified" | "synced";
  label: string;
  description: string;
}

interface SyncUploadPanelProps {
  selectedProvider: StorageProviderId;
  currentProviderName: string;
  isCurrentProviderConnected: boolean;
  activeWorkspace?: WorkspaceSession;
  workspaceSyncState: WorkspaceSyncStatus;
  isEncrypted: boolean;
  masterPassword: string;
  confirmPassword: string;
  isUploading: boolean;
  onSetIsEncrypted: (value: boolean) => void;
  onSetMasterPassword: (value: string) => void;
  onSetConfirmPassword: (value: string) => void;
  onUpload: () => void;
  onConnectDropbox: () => void;
  onOpenSettings: () => void;
}

export const SyncUploadPanel: React.FC<SyncUploadPanelProps> = ({
  selectedProvider,
  currentProviderName,
  isCurrentProviderConnected,
  activeWorkspace,
  workspaceSyncState,
  isEncrypted,
  masterPassword,
  confirmPassword,
  isUploading,
  onSetIsEncrypted,
  onSetMasterPassword,
  onSetConfirmPassword,
  onUpload,
  onConnectDropbox,
  onOpenSettings,
}) => {
  if (!isCurrentProviderConnected) {
    return (
      <EmptyState
        icon={<Cloud className="w-10 h-10 stroke-[1.25]" />}
        title={
          selectedProvider === "dropbox"
            ? "Dropbox is not connected"
            : "GitHub repository not configured"
        }
        description={
          selectedProvider === "dropbox"
            ? "Connect your Dropbox account via OAuth 2.0 PKCE to sync directly to your personal App folder."
            : "Configure your GitHub Personal Access Token to commit workspaces to your private repository."
        }
        actions={
          selectedProvider === "dropbox" ? (
            <button
              type="button"
              onClick={onConnectDropbox}
              className="px-4 py-1.5 bg-[var(--accent-blue)] hover:brightness-110 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-all cursor-pointer"
            >
              Connect Dropbox (PKCE)
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-1.5 bg-[var(--accent)] hover:opacity-90 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-opacity cursor-pointer"
            >
              Configure GitHub Credentials
            </button>
          )
        }
      />
    );
  }

  return (
    <div className="space-y-6 pt-1">
      {/* Active Workspace Status Banner */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <div className="text-[0.6875rem] font-medium tracking-wide uppercase text-[var(--text-muted)]">
            Active Workspace
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-base font-semibold text-[var(--text-main)]">
              {activeWorkspace?.name || "Workspace"}
            </span>
            <span className="text-[0.6875rem] px-2 py-0.5 rounded-full bg-[var(--bg-app)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono">
              {activeWorkspace?.tabs.length || 0} tabs
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {workspaceSyncState.description}
          </p>
        </div>

        <div className="shrink-0 pt-0.5">
          {workspaceSyncState.state === "not-connected" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-app)] border border-[var(--border-color)] text-[var(--text-muted)] text-xs font-medium">
              <CloudOff className="w-3.5 h-3.5" />
              <span>{workspaceSyncState.label}</span>
            </span>
          )}
          {workspaceSyncState.state === "new" && (
            <span
              style={{
                backgroundColor: "var(--status-info-bg)",
                borderColor: "var(--status-info-border)",
                color: "var(--status-info-text)",
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{workspaceSyncState.label}</span>
            </span>
          )}
          {workspaceSyncState.state === "modified" && (
            <span
              style={{
                backgroundColor: "var(--status-warning-bg)",
                borderColor: "var(--status-warning-border)",
                color: "var(--status-warning-text)",
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{workspaceSyncState.label}</span>
            </span>
          )}
          {workspaceSyncState.state === "synced" && (
            <span
              style={{
                backgroundColor: "var(--status-success-bg)",
                borderColor: "var(--status-success-border)",
                color: "var(--status-success-text)",
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{workspaceSyncState.label}</span>
            </span>
          )}
        </div>
      </div>

      {/* Encryption Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 text-[var(--text-main)] shrink-0 mt-0.5">
              {isEncrypted ? (
                <Lock className="w-4 h-4 text-[var(--accent)]" />
              ) : (
                <Unlock className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-main)]">
                Client-Side Encryption (Zero-Knowledge)
              </div>
              <div className="text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
                Your data is encrypted before leaving your browser.
              </div>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={isEncrypted}
              onChange={(e) => onSetIsEncrypted(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-[var(--border-color)] peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent)]"></div>
          </label>
        </div>

        {isEncrypted && (
          <div className="pt-1 space-y-3 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
                  Master Password
                </label>
                <input
                  type="password"
                  placeholder="Enter encryption password..."
                  value={masterPassword}
                  onChange={(e) => onSetMasterPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors"
                />
              </div>
              <div>
                <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
                  Confirm Master Password
                </label>
                <input
                  type="password"
                  placeholder="Confirm password..."
                  value={confirmPassword}
                  onChange={(e) => onSetConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors"
                />
              </div>
            </div>
            <InlineBanner
              variant="warning"
              compact
              dismissible={false}
              message="We do not store your password. If you lose this password, your encrypted cloud workspace cannot be recovered."
            />
          </div>
        )}
      </div>

      {/* Submit Action */}
      <div className="pt-2">
        <button
          onClick={onUpload}
          disabled={isUploading}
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
              : workspaceSyncState.state === "new"
                ? `Upload "${activeWorkspace?.name}" to ${currentProviderName}`
                : `Update "${activeWorkspace?.name}" on ${currentProviderName}`}
          </span>
        </button>
      </div>
    </div>
  );
};
