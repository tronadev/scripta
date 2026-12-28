import React, {
  useState,
  useEffect,
  useMemo,
  useTransition,
  useActionState,
  useCallback,
} from "react";
import { Cloud, Info, ChevronDown } from "lucide-react";
import { useCloudStorageStore } from "../store/cloudStorageStore";
import { cloudProviderRegistry } from "../registry/cloudProviderRegistry";
import { registerBuiltinCloudProviders } from "../registry/registerBuiltinProviders";
import { githubAdapter } from "../adapters/githubAdapter";
import {
  workspaceSyncService,
  type SyncedWorkspaceFileInfo,
} from "../services/workspaceSyncService";
import { workspaceSyncEngine } from "../engine/workspaceSyncEngine";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../workspace/hooks/useWorkspaceVault";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { localSnapshotRepository } from "../../../core/persistence";
import type { LocalWorkspaceSnapshot } from "../../../core/persistence/types";
import {
  isCloudStorageError,
  type GitHubAuthData,
  type StorageProviderId,
} from "../types/storage.types";
import { dialog } from "../../../shared/dialog/dialogStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { SegmentedControl } from "../../../shared/components/SegmentedControl";
import { MODAL_LAYOUT } from "../../../shared/constants/modal";
import { useUiStore } from "../../../app/store/uiStore";
import { GitHubConfigForm } from "./providers/GitHubConfigForm";
import { DropboxConfigView } from "./providers/DropboxConfigView";
import { SyncUploadPanel } from "./cloud-sync/SyncUploadPanel";
import { RemoteWorkspaceList } from "./cloud-sync/RemoteWorkspaceList";

registerBuiltinCloudProviders();

type CloudSyncTab = "sync" | "restore" | "settings";

const TAB_OPTIONS = [
  { value: "sync" as const, label: "Sync Current" },
  { value: "restore" as const, label: "Cloud List" },
  { value: "settings" as const, label: "Connection" },
];

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
}) => {
  const registeredProviders = useMemo(
    () => cloudProviderRegistry.getAll(),
    [],
  );
  const [selectedProvider, setSelectedProvider] = useState<StorageProviderId>(
    () =>
      useSettingsStore.getState().settings.cloudAutoSyncProviderId ||
      registeredProviders[0]?.id ||
      "dropbox",
  );
  const [activeTab, setActiveTab] = useState<CloudSyncTab>("sync");

  const providersStatus = useCloudStorageStore((s) => s.providers);
  const lastInitError = useCloudStorageStore((s) => s.lastInitError);
  const clearInitError = useCloudStorageStore((s) => s.clearInitError);
  const disconnectProvider = useCloudStorageStore((s) => s.disconnectProvider);
  const initCloudStatus = useCloudStorageStore((s) => s.initCloudStatus);

  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspace?.id);

  const autoSyncEnabled = useSettingsStore(
    (s) => s.settings.cloudAutoSyncEnabled ?? false,
  );
  const autoSyncIntervalSec = useSettingsStore(
    (s) => s.settings.cloudAutoSyncIntervalSec ?? 60,
  );
  const autoSyncProviderId = useSettingsStore(
    (s) => s.settings.cloudAutoSyncProviderId ?? null,
  );
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [isUploading, startUploadTransition] = useTransition();
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);

  const [remoteFiles, setRemoteFiles] = useState<SyncedWorkspaceFileInfo[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [restoringFile, setRestoringFile] = useState<string | null>(null);
  const [localSnapshots, setLocalSnapshots] = useState<LocalWorkspaceSnapshot[]>(
    [],
  );

  const currentDescriptor =
    cloudProviderRegistry.get(selectedProvider) ?? registeredProviders[0];
  const currentAdapter = currentDescriptor.adapter;
  const isCurrentProviderConnected = Boolean(
    providersStatus[currentDescriptor.id]?.connected,
  );

  // React 19 useActionState for GitHub PAT configuration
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

  const loadRemoteList = useCallback(async () => {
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
  }, [isCurrentProviderConnected, currentAdapter]);

  const loadLocalSnapshots = useCallback(async () => {
    if (!activeWorkspace) {
      setLocalSnapshots([]);
      return;
    }
    const items = await localSnapshotRepository.listSnapshots(activeWorkspace.id);
    setLocalSnapshots(items);
  }, [activeWorkspace]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void initCloudStatus().then(() => {
      if (active) {
        setSyncSuccessMsg(null);
        setSyncErrorMsg(null);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, initCloudStatus]);

  useEffect(() => {
    if (!isOpen || !isCurrentProviderConnected) return;
    let active = true;
    workspaceSyncService
      .listRemoteWorkspaces(currentAdapter)
      .then((list) => {
        if (active) setRemoteFiles(list);
      })
      .catch((err: unknown) => {
        if (active) {
          setSyncErrorMsg(
            err instanceof Error
              ? err.message
              : "Failed to list remote workspaces.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen, currentDescriptor.id, isCurrentProviderConnected, currentAdapter]);

  useEffect(() => {
    if (!isOpen || !activeWorkspace?.id) return;
    let active = true;
    void localSnapshotRepository
      .listSnapshots(activeWorkspace.id)
      .then((items) => {
        if (active) setLocalSnapshots(items);
      });
    return () => {
      active = false;
    };
  }, [isOpen, activeWorkspace?.id]);

  const workspaceSyncState = useMemo(() => {
    const matchingRemote = activeWorkspace
      ? remoteFiles.find((f) => f.workspaceId === activeWorkspace.id)
      : undefined;
    return workspaceSyncEngine.computeWorkspaceSyncState(
      activeWorkspace,
      currentDescriptor.id,
      isCurrentProviderConnected,
      matchingRemote,
    );
  }, [
    activeWorkspace,
    currentDescriptor.id,
    isCurrentProviderConnected,
    remoteFiles,
  ]);

  const handleStartOAuth = async () => {
    if (!currentDescriptor.startOAuthFlow) return;
    try {
      await currentDescriptor.startOAuthFlow();
    } catch (err: unknown) {
      setSyncErrorMsg(
        err instanceof Error
          ? err.message
          : `Failed to initiate ${currentDescriptor.name} login.`,
      );
    }
  };

  const handleUpload = (forceOverwrite = false) => {
    if (!activeWorkspace) return;
    setSyncSuccessMsg(null);
    setSyncErrorMsg(null);

    startUploadTransition(async () => {
      try {
        const result = await workspaceSyncService.uploadWorkspace(
          currentAdapter,
          activeWorkspace,
          { forceOverwrite },
        );

        await loadRemoteList();
        setSyncSuccessMsg(
          result.skippedNoChange
            ? `Workspace "${activeWorkspace.name}" is already up to date on ${currentDescriptor.name}.`
            : `Workspace "${activeWorkspace.name}" synced successfully to ${currentDescriptor.name}!`,
        );
      } catch (err: unknown) {
        if (isCloudStorageError(err) && err.code === "CONFLICT") {
          setSyncErrorMsg(
            "Conflict detected: remote version changed on another device. Choose Pull Cloud Version or Force Push Local.",
          );
        } else {
          setSyncErrorMsg(
            err instanceof Error
              ? err.message
              : "Failed to sync workspace to cloud.",
          );
        }
      }
    });
  };

  const handleRestore = async (file: SyncedWorkspaceFileInfo) => {
    setSyncSuccessMsg(null);
    setSyncErrorMsg(null);

    let password: string | undefined;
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
      password = input;
    }

    setRestoringFile(file.path);
    try {
      const restored = await workspaceSyncService.restoreWorkspace(
        currentAdapter,
        file.path,
        { password },
      );
      if (!restored) return;

      await loadLocalSnapshots();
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

  const handlePullActiveRemote = async () => {
    if (!activeWorkspace) return;
    const match = remoteFiles.find((f) => f.workspaceId === activeWorkspace.id);
    if (!match) {
      setSyncErrorMsg(
        `No remote version found for "${activeWorkspace.name}" on ${currentDescriptor.name}.`,
      );
      return;
    }
    await handleRestore(match);
  };

  const handleRestoreSnapshot = async (snapshotId: string) => {
    if (!activeWorkspace) return;
    try {
      await workspaceSyncService.restoreLocalSnapshot(
        snapshotId,
        activeWorkspace.id,
      );
      setSyncSuccessMsg("Restored workspace from local safety snapshot.");
      onClose();
    } catch (err: unknown) {
      setSyncErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to restore local snapshot.",
      );
    }
  };

  const handleDeleteRemote = async (file: SyncedWorkspaceFileInfo) => {
    const confirmed = await dialog.confirm({
      title: "Delete Cloud Workspace",
      message: `Are you sure you want to delete "${file.name}" from ${currentDescriptor.name}? This action cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "danger",
    });
    if (!confirmed) return;

    try {
      await workspaceSyncService.deleteRemoteWorkspace(
        currentAdapter,
        file.path,
        file.workspaceId,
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

  const handleShowServiceInfo = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await dialog.alert({
      title: `${currentDescriptor.name} Storage Details`,
      message: currentDescriptor.aboutDetails,
      variant: "info",
    });
  };

  const handleToggleAutoSync = (enabled: boolean) => {
    updateSettings({
      cloudAutoSyncEnabled: enabled,
      cloudAutoSyncProviderId: enabled
        ? currentDescriptor.id
        : autoSyncProviderId,
    });
  };

  if (!isOpen) return null;

  const githubAuth =
    (providersStatus.github?.authData as GitHubAuthData | null | undefined) ??
    null;

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      containerHeightClass={MODAL_LAYOUT.CONTAINER_HEIGHT_CLASSES}
      icon={<Cloud className="w-5 h-5" />}
      title="Cloud Workspace Sync"
      subtitle="Sync workspaces securely with conflict protection"
    >
      {/* Control Bars */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5 shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            Storage Provider
          </span>
          <div className="flex items-center gap-2">
            <DropdownMenu
              align="right"
              trigger={
                <button
                  type="button"
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-app)] hover:bg-[var(--bg-app)]/80 border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
                >
                  <span>{currentDescriptor.name}</span>
                  {isCurrentProviderConnected && (
                    <span
                      className="w-2 h-2 rounded-full bg-[var(--accent)]"
                      title="Connected"
                    />
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>
              }
            >
              {registeredProviders.map((provider) => {
                const connected = Boolean(providersStatus[provider.id]?.connected);
                return (
                  <DropdownMenu.Item
                    key={provider.id}
                    label={
                      <div className="flex items-center justify-between w-full">
                        <span>{provider.name}</span>
                        {connected && (
                          <span className="w-2 h-2 rounded-full bg-[var(--accent)] ml-2" />
                        )}
                      </div>
                    }
                    checked={currentDescriptor.id === provider.id}
                    onSelect={() => setSelectedProvider(provider.id)}
                  />
                );
              })}
            </DropdownMenu>

            <button
              type="button"
              onClick={(e) => void handleShowServiceInfo(e)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-app)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
              title={`About ${currentDescriptor.name} integration`}
            >
              <Info className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              <span>About</span>
            </button>
          </div>
        </div>

        <SegmentedControl<CloudSyncTab>
          options={TAB_OPTIONS}
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel="Cloud Sync Sections"
          size="sm"
          className="w-full"
        />
      </div>

      {/* Notifications */}
      {lastInitError && (
        <div className="mx-4 mt-3 shrink-0">
          <InlineBanner
            message={`Connection error: ${lastInitError}`}
            variant="error"
            onDismiss={clearInitError}
          />
        </div>
      )}
      {syncSuccessMsg && (
        <div className="mx-4 mt-3 shrink-0">
          <InlineBanner
            message={syncSuccessMsg}
            variant="success"
            onDismiss={() => setSyncSuccessMsg(null)}
            autoDismissMs={6000}
          />
        </div>
      )}
      {syncErrorMsg && (
        <div className="mx-4 mt-3 shrink-0">
          <InlineBanner
            message={syncErrorMsg}
            variant="error"
            onDismiss={() => setSyncErrorMsg(null)}
          />
        </div>
      )}

      {/* Modal Body */}
      <div className="p-4 overflow-y-auto flex-1 min-h-0">
        {activeTab === "sync" && (
          <SyncUploadPanel
            provider={currentDescriptor}
            isCurrentProviderConnected={isCurrentProviderConnected}
            activeWorkspace={activeWorkspace}
            isWorkspaceLocked={isWorkspaceLocked}
            workspaceSyncState={workspaceSyncState}
            isUploading={isUploading}
            autoSyncEnabled={autoSyncEnabled}
            autoSyncIntervalSec={autoSyncIntervalSec}
            autoSyncProviderId={autoSyncProviderId}
            localSnapshots={localSnapshots}
            onToggleAutoSync={handleToggleAutoSync}
            onChangeAutoSyncInterval={(sec) =>
              updateSettings({ cloudAutoSyncIntervalSec: sec })
            }
            onUpload={handleUpload}
            onPullRemote={() => void handlePullActiveRemote()}
            onRestoreSnapshot={(id) => void handleRestoreSnapshot(id)}
            onOpenSettings={() => setActiveTab("settings")}
            onStartOAuth={
              currentDescriptor.startOAuthFlow
                ? () => void handleStartOAuth()
                : undefined
            }
            onOpenWorkspaceInfo={() => {
              onClose();
              useUiStore.getState().openModal("workspaceInfo");
            }}
          />
        )}

        {activeTab === "restore" && (
          <RemoteWorkspaceList
            currentProviderName={currentDescriptor.name}
            remoteFiles={remoteFiles}
            isLoadingList={isLoadingList}
            restoringFile={restoringFile}
            onRefresh={() => void loadRemoteList()}
            onRestore={(file) => void handleRestore(file)}
            onDelete={(file) => void handleDeleteRemote(file)}
          />
        )}

        {activeTab === "settings" && (
          <div className="pt-1">
            {currentDescriptor.id === "dropbox" ? (
              <DropboxConfigView
                isDropboxConnected={isCurrentProviderConnected}
                onConnect={() => void handleStartOAuth()}
                onDisconnect={() => void disconnectProvider("dropbox")}
              />
            ) : currentDescriptor.id === "github" ? (
              <GitHubConfigForm
                githubAuth={githubAuth}
                isGitHubConnected={isCurrentProviderConnected}
                isSavingGitHub={isSavingGitHub}
                submitGitHubAction={submitGitHubAction}
                onDisconnect={() => void disconnectProvider("github")}
              />
            ) : null}
          </div>
        )}
      </div>
    </ModalWrapper>
  );
};
