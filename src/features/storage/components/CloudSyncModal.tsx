import React, {
  useState,
  useEffect,
  useMemo,
  useTransition,
  useActionState,
} from "react";
import {
  Cloud,
  Info,
  ChevronDown,
} from "lucide-react";
import { useCloudStorageStore } from "../store/cloudStorageStore";
import { dropboxAdapter } from "../adapters/dropboxAdapter";
import { githubAdapter } from "../adapters/githubAdapter";
import {
  workspaceSyncService,
  type SyncedWorkspaceFileInfo,
} from "../services/workspaceSyncService";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import {
  type StorageProviderId,
  type CloudStorageAdapter,
  CLOUD_PROVIDER_NAMES,
} from "../types/storage.types";
import { dialog } from "../../../shared/dialog/dialogStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { GitHubConfigForm } from "./providers/GitHubConfigForm";
import { DropboxConfigView } from "./providers/DropboxConfigView";
import { SyncUploadPanel } from "./cloud-sync/SyncUploadPanel";
import { RemoteWorkspaceList } from "./cloud-sync/RemoteWorkspaceList";

const CLOUD_ADAPTERS: Record<StorageProviderId, CloudStorageAdapter> = {
  dropbox: dropboxAdapter,
  github: githubAdapter,
};

const getCloudAdapter = (id: StorageProviderId): CloudStorageAdapter =>
  CLOUD_ADAPTERS[id];

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedProvider, setSelectedProvider] =
    useState<StorageProviderId>("dropbox");
  const [activeTab, setActiveTab] = useState<"sync" | "restore" | "settings">(
    "sync",
  );

  // Store bindings
  const providersStatus = useCloudStorageStore((s) => s.providers);
  const isDropboxConnected = Boolean(providersStatus.dropbox?.connected);
  const isGitHubConnected = Boolean(providersStatus.github?.connected);
  const githubAuth =
    (providersStatus.github?.authData as
      | import("../types/storage.types").GitHubAuthData
      | null
      | undefined) ?? null;
  const disconnectProvider = useCloudStorageStore((s) => s.disconnectProvider);
  const initCloudStatus = useCloudStorageStore((s) => s.initCloudStatus);

  // Workspaces
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const markWorkspaceSynced = useWorkspaceStore((s) => s.markWorkspaceSynced);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  // Upload/Sync State
  const [isEncrypted, setIsEncrypted] = useState(false);
  const [masterPassword, setMasterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isUploading, startUploadTransition] = useTransition();
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);

  // Remote List & Restore State
  const [remoteFiles, setRemoteFiles] = useState<SyncedWorkspaceFileInfo[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [restoringFile, setRestoringFile] = useState<string | null>(null);

  // Centralized current adapter
  const currentAdapter = getCloudAdapter(selectedProvider);
  const currentProviderName = CLOUD_PROVIDER_NAMES[selectedProvider];

  const isCurrentProviderConnected =
    selectedProvider === "dropbox" ? isDropboxConnected : isGitHubConnected;

  // React 19 useActionState for GitHub Form configuration
  const [, submitGitHubAction, isSavingGitHub] = useActionState(
    async (_prevState: unknown, formData: FormData) => {
      const token = (formData.get("token") as string)?.trim();
      const owner = (formData.get("owner") as string)?.trim();
      const repo = (formData.get("repo") as string)?.trim();
      const branch = (formData.get("branch") as string)?.trim() || "main";

      setSyncErrorMsg(null);
      setSyncSuccessMsg(null);

      if (!token || !owner || !repo) {
        setSyncErrorMsg(
          "Please fill in GitHub Token, Owner/Username, and Repo.",
        );
        return null;
      }

      try {
        await githubAdapter.configure(token, owner, repo, branch);
        await initCloudStatus();
        setSyncSuccessMsg("GitHub connected and verified successfully!");
        setActiveTab("sync");
        return { success: true };
      } catch (err: unknown) {
        setSyncErrorMsg(
          err instanceof Error ? err.message : "GitHub configuration failed.",
        );
        return { error: true };
      }
    },
    null,
  );

  const loadRemoteList = async () => {
    if (!isCurrentProviderConnected) {
      setRemoteFiles([]);
      return;
    }
    setIsLoadingList(true);
    setSyncErrorMsg(null);
    try {
      const list =
        await workspaceSyncService.listRemoteWorkspaces(currentAdapter);
      setRemoteFiles(list);
    } catch (err: unknown) {
      setSyncErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to list remote workspaces.",
      );
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      initCloudStatus();
      setSyncSuccessMsg(null);
      setSyncErrorMsg(null);
    }
  }, [isOpen, initCloudStatus]);

  // Load remote list when modal is opened or provider changes, so badge status is always up to date
  useEffect(() => {
    if (isOpen && isCurrentProviderConnected) {
      loadRemoteList();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedProvider, isCurrentProviderConnected]);

  // Lightweight O(1) computation for the 4 Badge states
  const workspaceSyncState = useMemo<{
    state: "not-connected" | "new" | "modified" | "synced";
    label: string;
    description: string;
  }>(() => {
    if (!isCurrentProviderConnected) {
      return {
        state: "not-connected",
        label: "Not Connected",
        description: "Connect this provider to enable cloud synchronization.",
      };
    }

    if (!activeWorkspace) {
      return {
        state: "new",
        label: "Ready",
        description: "No workspace loaded.",
      };
    }

    // Check if cloud has a file for active workspace ID
    const matchingRemote = remoteFiles.find(
      (f) => f.workspaceId === activeWorkspace.id,
    );

    if (!matchingRemote) {
      return {
        state: "new",
        label: "New",
        description:
          "This workspace has never been uploaded to this cloud account.",
      };
    }

    // Compare timestamps O(1)
    const lastSynced =
      activeWorkspace.lastSyncedAt || matchingRemote.updatedAt || 0;
    if (activeWorkspace.updatedAt > lastSynced) {
      return {
        state: "modified",
        label: "Modified",
        description: "Workspace has local edits since the last cloud sync.",
      };
    }

    return {
      state: "synced",
      label: "Synced",
      description: "Local workspace is completely in sync with cloud storage.",
    };
  }, [isCurrentProviderConnected, activeWorkspace, remoteFiles]);

  const handleDropboxConnect = async () => {
    try {
      await dropboxAdapter.startAuthFlow();
    } catch (err: unknown) {
      setSyncErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to initiate Dropbox login.",
      );
    }
  };

  const handleUpload = () => {
    if (!activeWorkspace) return;
    setSyncSuccessMsg(null);
    setSyncErrorMsg(null);

    if (isEncrypted) {
      if (!masterPassword || masterPassword.length < 6) {
        setSyncErrorMsg("Master Password must be at least 6 characters long.");
        return;
      }
      if (masterPassword !== confirmPassword) {
        setSyncErrorMsg("Passwords do not match. Please verify.");
        return;
      }
    }

    startUploadTransition(async () => {
      try {
        const syncTime = Date.now();
        await workspaceSyncService.uploadWorkspace(
          currentAdapter,
          activeWorkspace,
          {
            isEncrypted,
            password: isEncrypted ? masterPassword : undefined,
          },
          syncTime,
        );

        await markWorkspaceSynced(
          activeWorkspace.id,
          selectedProvider,
          syncTime,
        );

        // Optimistically update remote file in state so badge and list update immediately
        const sanitizedName = activeWorkspace.name
          .trim()
          .replace(/[^a-zA-Z0-9_\-\s]/g, "")
          .replace(/\s+/g, "_");
        const ext = isEncrypted ? "enc" : "json";
        const newFilePath = `workspaces/${sanitizedName || "workspace"}__${activeWorkspace.tabs.length}tabs__${syncTime}__${activeWorkspace.id}.${ext}`;

        setRemoteFiles((prev) => {
          const filtered = prev.filter(
            (f) => f.workspaceId !== activeWorkspace.id,
          );
          return [
            {
              name: activeWorkspace.name,
              fileName: newFilePath.split("/").pop() || "",
              workspaceId: activeWorkspace.id,
              tabCount: activeWorkspace.tabs.length,
              path: newFilePath,
              isEncrypted,
              updatedAt: syncTime,
            },
            ...filtered,
          ];
        });

        // Background reload to reconcile
        loadRemoteList();

        setSyncSuccessMsg(
          `Workspace "${activeWorkspace.name}" synced successfully to ${currentAdapter.name}!`,
        );
        setMasterPassword("");
        setConfirmPassword("");
      } catch (err: unknown) {
        setSyncErrorMsg(
          err instanceof Error
            ? err.message
            : "Failed to sync workspace to cloud.",
        );
      }
    });
  };

  const handleRestore = async (file: SyncedWorkspaceFileInfo) => {
    setSyncSuccessMsg(null);
    setSyncErrorMsg(null);

    let pwd: string | undefined;

    if (file.isEncrypted) {
      const input = await dialog.prompt({
        title: "Decrypt & Restore Workspace",
        message: `Enter the Master Password to unlock "${file.name}":`,
        placeholder: "Master password...",
        inputType: "password",
        confirmText: "Decrypt & Restore",
        cancelText: "Cancel",
        validate: (v) => (!v || !v.trim() ? "Password is required" : null),
      });

      if (!input) return;
      pwd = input;
    }

    setRestoringFile(file.path);

    try {
      const restored = await workspaceSyncService.restoreWorkspace(
        currentAdapter,
        file.path,
        pwd,
      );

      if (!restored) {
        // User cancelled in confirmation dialog
        return;
      }

      setSyncSuccessMsg(
        `Workspace "${restored.name}" restored successfully and activated!`,
      );
      onClose();
    } catch (err: unknown) {
      setSyncErrorMsg(
        err instanceof Error ? err.message : "Failed to restore workspace.",
      );
    } finally {
      setRestoringFile(null);
    }
  };

  const handleDeleteRemote = async (file: SyncedWorkspaceFileInfo) => {
    const confirmed = await dialog.confirm({
      title: "Delete Cloud Workspace",
      message: `Are you sure you want to delete "${file.name}" from ${currentProviderName}? This action cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "danger",
    });

    if (!confirmed) return;

    try {
      await workspaceSyncService.deleteRemoteWorkspace(
        currentAdapter,
        file.path,
      );
      setRemoteFiles((prev) => prev.filter((f) => f.path !== file.path));
    } catch (err: unknown) {
      setSyncErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to delete remote workspace.",
      );
    }
  };

  const handleShowServiceInfo = async (
    e: React.MouseEvent,
    provider: StorageProviderId,
  ) => {
    e.stopPropagation();
    if (provider === "dropbox") {
      await dialog.alert({
        title: "Dropbox Storage Details",
        message:
          "Dropbox connects via OAuth 2.0 PKCE directly from your browser.\n\n• Dedicated Folder: Files are stored strictly inside your private App Folder at '/Apps/Scripta Text Editor/workspaces/'.\n• Privacy: Scripta cannot view, access, or modify any other files in your Dropbox.\n• Mode: Supports both transparent Raw JSON and Zero-Knowledge AES-GCM Encrypted files.",
        variant: "info",
      });
    } else {
      await dialog.alert({
        title: "GitHub Storage Details",
        message:
          "GitHub connects using your Personal Access Token (PAT) directly from the client.\n\n• Target Repository: Workspaces are committed directly to the repository and branch of your choice (e.g. 'owner/repo').\n• Security: Your token is stored locally in your browser's IndexedDB and never sent to any intermediary server.\n• Mode: Workspaces can be committed as Raw JSON or AES-GCM Encrypted files.",
        variant: "info",
      });
    }
  };

  if (!isOpen) return null;

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Cloud className="w-5 h-5" />}
      title="Cloud Workspace Sync"
      subtitle="Sync workspaces to your personal cloud"
    >
      {/* Control Bars: 2 Distinct Rows for visual breathing room */}
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5 shrink-0">
          {/* Row 1: Cloud Service Provider Selection */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              Storage Provider
            </span>
            <div className="flex items-center gap-2">
              {/* Provider Dropdown Menu */}
              <DropdownMenu
                align="right"
                trigger={
                  <button
                    type="button"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-app)] hover:bg-[var(--bg-app)]/80 border border-[var(--border-color)] text-[var(--text-main)] transition-colors"
                  >
                    <span>
                      {selectedProvider === "dropbox" ? "Dropbox" : "GitHub"}
                    </span>
                    {((selectedProvider === "dropbox" && isDropboxConnected) ||
                      (selectedProvider === "github" && isGitHubConnected)) && (
                      <span
                        className="w-2 h-2 rounded-full bg-[var(--accent)]"
                        title="Connected"
                      />
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </button>
                }
              >
                <DropdownMenu.Item
                  label={
                    <div className="flex items-center justify-between w-full">
                      <span>Dropbox</span>
                      {isDropboxConnected && (
                        <span className="w-2 h-2 rounded-full bg-[var(--accent)] ml-2" />
                      )}
                    </div>
                  }
                  checked={selectedProvider === "dropbox"}
                  onSelect={() => setSelectedProvider("dropbox")}
                />
                <DropdownMenu.Item
                  label={
                    <div className="flex items-center justify-between w-full">
                      <span>GitHub</span>
                      {isGitHubConnected && (
                        <span className="w-2 h-2 rounded-full bg-[var(--accent)] ml-2" />
                      )}
                    </div>
                  }
                  checked={selectedProvider === "github"}
                  onSelect={() => setSelectedProvider("github")}
                />
              </DropdownMenu>

              {/* Standalone About Button */}
              <button
                type="button"
                onClick={(e) => void handleShowServiceInfo(e, selectedProvider)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-app)] border border-[var(--border-subtle)] transition-colors"
                title={`About ${selectedProvider === "dropbox" ? "Dropbox" : "GitHub"} integration`}
              >
                <Info className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                <span>About</span>
              </button>
            </div>
          </div>

          {/* Row 2: Segmented Action Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-[var(--bg-app)] p-1 rounded-lg border border-[var(--border-subtle)]">
            <button
              onClick={() => setActiveTab("sync")}
              className={`py-1.5 rounded-md text-xs font-medium transition-all text-center ${
                activeTab === "sync"
                  ? "bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              Sync Current
            </button>
            <button
              onClick={() => setActiveTab("restore")}
              className={`py-1.5 rounded-md text-xs font-medium transition-all text-center ${
                activeTab === "restore"
                  ? "bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              Cloud List
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`py-1.5 rounded-md text-xs font-medium transition-all text-center ${
                activeTab === "settings"
                  ? "bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              Connection
            </button>
          </div>
        </div>

        {/* Notifications (Dismissible with internal state & auto-dismiss) */}
        {syncSuccessMsg && (
          <div className="mx-4 mt-4">
            <InlineBanner
              message={syncSuccessMsg}
              variant="success"
              onDismiss={() => setSyncSuccessMsg(null)}
              autoDismissMs={6000}
            />
          </div>
        )}
        {syncErrorMsg && (
          <div className="mx-4 mt-4">
            <InlineBanner
              message={syncErrorMsg}
              variant="error"
              onDismiss={() => setSyncErrorMsg(null)}
            />
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto space-y-5 flex-1">
          {/* TAB 1: SYNC CURRENT WORKSPACE */}
          {activeTab === "sync" && (
            <SyncUploadPanel
              selectedProvider={selectedProvider}
              currentProviderName={currentProviderName}
              isCurrentProviderConnected={isCurrentProviderConnected}
              activeWorkspace={activeWorkspace}
              workspaceSyncState={workspaceSyncState}
              isEncrypted={isEncrypted}
              masterPassword={masterPassword}
              confirmPassword={confirmPassword}
              isUploading={isUploading}
              onSetIsEncrypted={setIsEncrypted}
              onSetMasterPassword={setMasterPassword}
              onSetConfirmPassword={setConfirmPassword}
              onUpload={handleUpload}
              onConnectDropbox={handleDropboxConnect}
              onOpenSettings={() => setActiveTab("settings")}
            />
          )}

          {/* TAB 2: RESTORE / REMOTE WORKSPACES */}
          {activeTab === "restore" && (
            <RemoteWorkspaceList
              currentProviderName={currentProviderName}
              remoteFiles={remoteFiles}
              isLoadingList={isLoadingList}
              restoringFile={restoringFile}
              onRefresh={loadRemoteList}
              onRestore={handleRestore}
              onDelete={handleDeleteRemote}
            />
          )}

          {/* TAB 3: CONNECTION SETTINGS */}
          {activeTab === "settings" && (
            <div className="pt-1">
              {selectedProvider === "dropbox" ? (
                <DropboxConfigView
                  isDropboxConnected={isDropboxConnected}
                  onConnect={handleDropboxConnect}
                  onDisconnect={() => disconnectProvider("dropbox")}
                />
              ) : (
                <GitHubConfigForm
                  githubAuth={githubAuth}
                  isGitHubConnected={isGitHubConnected}
                  isSavingGitHub={isSavingGitHub}
                  submitGitHubAction={submitGitHubAction}
                  onDisconnect={() => disconnectProvider("github")}
                />
              )}
            </div>
          )}
        </div>
    </ModalWrapper>
  );
};
