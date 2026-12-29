import React, {
  useState,
  useEffect,
  useMemo,
  useTransition,
  useActionState,
  useCallback,
} from "react";
import {
  Cloud,
  Info,
  ChevronDown,
  RefreshCw,
  KeyRound,
} from "lucide-react";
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
import { formatDateTime } from "../../../core/utils/dateUtils";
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
import {
  getDuplicateWorkspaceNames,
  getShortWorkspaceId,
} from "./cloud-sync/remoteWorkspaceUtils";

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

  const formatRemoteLabel = (file: SyncedWorkspaceFileInfo): string => {
    const duplicateNames = getDuplicateWorkspaceNames(remoteFiles);
    if (duplicateNames.has(file.name.trim().toLowerCase())) {
      return `"${file.name}" (#${getShortWorkspaceId(file.workspaceId)})`;
    }
    return `"${file.name}"`;
  };

  const handleRestore = async (file: SyncedWorkspaceFileInfo) => {
    setSyncSuccessMsg(null);
    setSyncErrorMsg(null);

    const isCurrentWorkspace =
      Boolean(activeWorkspace) && activeWorkspace?.id === file.workspaceId;

    let password: string | undefined;
    if (file.isEncrypted) {
      const input = await dialog.prompt({
        title: isCurrentWorkspace
          ? "Pull & Replace Current Workspace"
          : "Decrypt & Restore Workspace",
        message: isCurrentWorkspace
          ? `Enter the Master Password to pull ${formatRemoteLabel(file)} from ${currentDescriptor.name} and replace your current local workspace (a local snapshot is saved first):`
          : `Enter the Master Password to unlock ${formatRemoteLabel(file)}:`,
        placeholder: "Master password...",
        inputType: "password",
        confirmText: isCurrentWorkspace
          ? "Decrypt & Replace"
          : "Decrypt & Restore",
        cancelText: "Cancel",
        validate: (v) => (!v || !v.trim() ? "Password is required" : null),
      });
      if (!input) return;
      password = input;
    } else if (isCurrentWorkspace) {
      const confirmed = await dialog.confirm({
        title: "Pull & Replace Current Workspace",
        message: `Replace your currently open workspace ${formatRemoteLabel(file)} with the cloud version from ${currentDescriptor.name}? A local safety snapshot will be saved automatically.`,
        confirmText: "Pull & Replace",
        cancelText: "Cancel",
        variant: "warning",
      });
      if (!confirmed) return;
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
    const snap = localSnapshots.find((s) => s.id === snapshotId);
    const currentTabCount = activeWorkspace.vault
      ? (activeWorkspace.tabCount ?? activeWorkspace.tabs.length)
      : activeWorkspace.tabs.length;
    const confirmed = await dialog.confirm({
      title: "Restore Local Snapshot",
      message: snap
        ? `Replace "${activeWorkspace.name}" (${currentTabCount} ${currentTabCount === 1 ? "tab" : "tabs"}) with snapshot from ${formatDateTime(snap.createdAt)} (${snap.tabCount} ${snap.tabCount === 1 ? "tab" : "tabs"})?`
        : `Replace "${activeWorkspace.name}" with the selected local snapshot?`,
      confirmText: "Restore Snapshot",
      cancelText: "Cancel",
      variant: "warning",
    });
    if (!confirmed) return;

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

  const confirmDisconnect = async (
    providerId: StorageProviderId,
    providerName: string,
  ) => {
    const confirmed = await dialog.confirm({
      title: `Disconnect ${providerName}`,
      message: `Disconnecting removes the local access token from your browser. Your local workspaces and ${providerName} backups will not be deleted, and Auto-Sync will pause.`,
      confirmText: "Disconnect",
      cancelText: "Cancel",
      variant: "danger",
    });
    if (confirmed) {
      await disconnectProvider(providerId);
    }
  };

  const handleDeleteRemote = async (file: SyncedWorkspaceFileInfo) => {
    const isCurrentWorkspace =
      Boolean(activeWorkspace) && activeWorkspace?.id === file.workspaceId;
    const confirmed = await dialog.confirm({
      title: isCurrentWorkspace
        ? "Delete Current Workspace Backup"
        : "Delete Cloud Workspace",
      message: isCurrentWorkspace
        ? `This is the cloud backup for your currently open workspace ${formatRemoteLabel(file)}. Deleting it removes the copy on ${currentDescriptor.name} (your local workspace stays intact). This action cannot be undone.`
        : `Are you sure you want to delete ${formatRemoteLabel(file)} from ${currentDescriptor.name}? This action cannot be undone.`,
      confirmText: isCurrentWorkspace ? "Delete Cloud Backup" : "Delete",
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

  const navItems: Array<{
    id: CloudSyncTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "sync",
      label: "Sync Current",
      icon: <RefreshCw className="w-4 h-4" />,
    },
    {
      id: "restore",
      label: "Cloud List",
      icon: <Cloud className="w-4 h-4" />,
    },
    {
      id: "settings",
      label: "Connection",
      icon: <KeyRound className="w-4 h-4" />,
    },
  ];

  const providerDropdown = (
    <DropdownMenu
      align="left"
      trigger={
        <button
          type="button"
          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <span className="truncate">{currentDescriptor.name}</span>
            {isCurrentProviderConnected && (
              <span
                className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0"
                title="Connected"
                aria-label="Connected"
              />
            )}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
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
  );

  const notifications = (
    <>
      {lastInitError && (
        <div className="mb-3">
          <InlineBanner
            message={`Connection error: ${lastInitError}`}
            variant="error"
            onDismiss={clearInitError}
          />
        </div>
      )}
      {syncSuccessMsg && (
        <div className="mb-3">
          <InlineBanner
            message={syncSuccessMsg}
            variant="success"
            onDismiss={() => setSyncSuccessMsg(null)}
            autoDismissMs={6000}
          />
        </div>
      )}
      {syncErrorMsg && (
        <div className="mb-3">
          <InlineBanner
            message={syncErrorMsg}
            variant="error"
            onDismiss={() => setSyncErrorMsg(null)}
          />
        </div>
      )}
    </>
  );

  const activeContent = (
    <>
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
          onUnlockWorkspace={onClose}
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
          activeWorkspaceId={activeWorkspace?.id ?? null}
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
              onDisconnect={() => {
                void confirmDisconnect("dropbox", "Dropbox");
              }}
            />
          ) : currentDescriptor.id === "github" ? (
            <GitHubConfigForm
              githubAuth={githubAuth}
              isGitHubConnected={isCurrentProviderConnected}
              isSavingGitHub={isSavingGitHub}
              submitGitHubAction={submitGitHubAction}
              onDisconnect={() => {
                void confirmDisconnect("github", "GitHub");
              }}
            />
          ) : null}
        </div>
      )}
    </>
  );

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      containerHeightClass={MODAL_LAYOUT.CONTAINER_HEIGHT_CLASSES}
      icon={<Cloud className="w-5 h-5" />}
      title="Cloud Workspace Sync"
      footer={
        <>
          <button
            type="button"
            onClick={(e) => void handleShowServiceInfo(e)}
            title={`About ${currentDescriptor.name} integration`}
            className="flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span>About {currentDescriptor.name}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[var(--text-main)] font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </>
      }
    >
      {/* Desktop 2-Column Layout (md+) matching Preferences */}
      <div className="hidden md:flex flex-1 overflow-hidden">
        <aside className="w-52 bg-[var(--bg-app)]/60 border-r border-[var(--border-subtle)] p-2.5 flex flex-col gap-3 shrink-0 overflow-y-auto">
          <div className="space-y-1.5">
            <div className="px-1 text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)] select-none">
              Storage Provider
            </div>
            {providerDropdown}
          </div>

          <div className="space-y-0.5">
            <div className="px-2.5 pb-1 text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)] select-none">
              Sync
            </div>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-1.5 rounded-sm text-xs font-semibold flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                    isActive
                      ? "bg-[var(--accent)]/12 text-[var(--accent)] border-l-2 border-[var(--accent)] pl-[calc(0.75rem-2px)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--text-main)]"
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-auto pt-3 border-t border-[var(--border-subtle)] px-1 text-[0.6875rem] text-[var(--text-muted)]">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isCurrentProviderConnected
                    ? "bg-[var(--accent)]"
                    : "bg-[var(--text-subtle)]"
                }`}
              />
              <span>
                {isCurrentProviderConnected ? "Connected" : "Not connected"}
              </span>
            </div>
          </div>
        </aside>

        <div className="flex-1 overflow-y-auto p-5 min-h-0 bg-[var(--bg-modal-pane)]">
          {notifications}
          {activeContent}
        </div>
      </div>

      {/* Mobile Stacked Layout (<md) */}
      <div className="flex md:hidden flex-1 flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[0.6875rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider shrink-0">
              Storage Provider
            </span>
            <div className="w-40">{providerDropdown}</div>
          </div>
          <SegmentedControl<CloudSyncTab>
            options={TAB_OPTIONS}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Cloud Sync Sections"
            size="sm"
            fullWidth
          />
        </div>
        <div className="p-4 overflow-y-auto flex-1 min-h-0 bg-[var(--bg-modal-pane)]">
          {notifications}
          {activeContent}
        </div>
      </div>
    </ModalWrapper>
  );
};
