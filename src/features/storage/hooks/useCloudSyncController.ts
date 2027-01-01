import type React from "react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { useCloudStorageStore } from "../store/cloudStorageStore";
import { cloudProviderRegistry } from "../registry/cloudProviderRegistry";
import { registerBuiltinCloudProviders } from "../registry/registerBuiltinProviders";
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
  type StorageProviderId,
} from "../types/storage.types";
import { dialog } from "../../../shared/dialog/dialogStore";
import {
  getDuplicateWorkspaceNames,
  getShortWorkspaceId,
} from "../components/cloud-sync/remoteWorkspaceUtils";
import { useRemoteWorkspaces } from "./useRemoteWorkspaces";
import { useSyncRuntimeStore } from "../store/syncRuntimeStore";

registerBuiltinCloudProviders();

export type CloudSyncTab = "sync" | "restore" | "settings";

export interface ScopedNotice {
  providerId: StorageProviderId;
  variant: "success" | "error";
  message: string;
}

export function getRemoteItemKey(
  providerId: StorageProviderId,
  filePath: string,
): string {
  return `${providerId}:${filePath}`;
}

interface UseCloudSyncControllerOptions {
  isOpen: boolean;
  onClose: () => void;
}

export function useCloudSyncController({
  isOpen,
  onClose,
}: UseCloudSyncControllerOptions) {
  const registeredProviders = useMemo(
    () => cloudProviderRegistry.getAll(),
    [],
  );

  const [userSelectedProvider, setUserSelectedProvider] =
    useState<StorageProviderId | null>(null);
  const [activeTab, setActiveTab] = useState<CloudSyncTab>("sync");

  const providersStatus = useCloudStorageStore((s) => s.providers);
  const isCloudStatusInitialized = useCloudStorageStore((s) => s.isInitialized);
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
  const [notice, setNotice] = useState<ScopedNotice | null>(null);
  const [restoringFileKey, setRestoringFileKey] = useState<string | null>(null);
  const [deletingFileKey, setDeletingFileKey] = useState<string | null>(null);
  const [localSnapshots, setLocalSnapshots] = useState<
    LocalWorkspaceSnapshot[]
  >([]);
  const [isConflictResolverOpen, setIsConflictResolverOpen] = useState(false);

  const selectedProvider = useMemo<StorageProviderId>(() => {
    if (
      userSelectedProvider &&
      cloudProviderRegistry.has(userSelectedProvider)
    ) {
      return userSelectedProvider;
    }
    if (
      autoSyncProviderId &&
      providersStatus[autoSyncProviderId]?.connected &&
      cloudProviderRegistry.has(autoSyncProviderId)
    ) {
      return autoSyncProviderId;
    }
    const firstConnected = registeredProviders.find(
      (p) => providersStatus[p.id]?.connected,
    );
    if (firstConnected) return firstConnected.id;
    if (autoSyncProviderId && cloudProviderRegistry.has(autoSyncProviderId)) {
      return autoSyncProviderId;
    }
    return registeredProviders[0]?.id ?? "dropbox";
  }, [
    userSelectedProvider,
    autoSyncProviderId,
    providersStatus,
    registeredProviders,
  ]);

  const currentDescriptor =
    cloudProviderRegistry.get(selectedProvider) ?? registeredProviders[0];
  const currentAdapter = currentDescriptor.adapter;
  const isCurrentProviderConnected = Boolean(
    providersStatus[currentDescriptor.id]?.connected,
  );

  const shouldFetchRemote = activeTab === "sync" || activeTab === "restore";

  const {
    status: remoteListStatus,
    files: remoteFiles,
    error: remoteListError,
    isRefreshing: isRefreshingList,
    refresh: refreshRemoteListRaw,
    removeFile: removeRemoteFile,
    invalidateProvider,
  } = useRemoteWorkspaces({
    isOpen,
    providerId: currentDescriptor.id,
    adapter: currentAdapter,
    isConnected: isCurrentProviderConnected,
    shouldFetch: shouldFetchRemote,
  });

  const showSuccess = useCallback(
    (providerId: StorageProviderId, message: string) => {
      setNotice({ providerId, variant: "success", message });
    },
    [],
  );

  const showError = useCallback(
    (providerId: StorageProviderId, message: string) => {
      setNotice({ providerId, variant: "error", message });
    },
    [],
  );

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const selectProvider = useCallback((providerId: StorageProviderId) => {
    setUserSelectedProvider(providerId);
    setNotice(null);
    setIsConflictResolverOpen(false);
  }, []);

  const loadLocalSnapshots = useCallback(async () => {
    if (!activeWorkspace) {
      setLocalSnapshots([]);
      return;
    }
    const items = await localSnapshotRepository.listSnapshots(
      activeWorkspace.id,
    );
    setLocalSnapshots(items);
  }, [activeWorkspace]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void initCloudStatus().then(() => {
      if (active) {
        setNotice(null);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, initCloudStatus]);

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

  // Propagate remote-detected conflict into global runtime store so toolbar badge
  // and status bar update immediately without waiting for a push or auto-sync cycle.
  useEffect(() => {
    if (!activeWorkspace || workspaceSyncState.state !== "conflict") return;
    const current =
      useSyncRuntimeStore.getState().byWorkspace[activeWorkspace.id];
    if (current?.phase === "conflict" || current?.phase === "syncing") return;
    useSyncRuntimeStore.getState().setStatus(activeWorkspace.id, {
      phase: "conflict",
      providerId: currentDescriptor.id,
      lastError: workspaceSyncState.description,
    });
  }, [
    activeWorkspace,
    currentDescriptor.id,
    workspaceSyncState.state,
    workspaceSyncState.description,
  ]);

  const visibleNotice =
    notice && notice.providerId === currentDescriptor.id ? notice : null;

  const handleRefreshRemoteList = useCallback(async () => {
    const providerId = currentDescriptor.id;
    const result = await refreshRemoteListRaw();
    if (!result.ok && !result.aborted && result.hadCachedFiles && result.error) {
      showError(providerId, result.error);
    } else if (result.ok) {
      setNotice((prev) =>
        prev?.providerId === providerId && prev.variant === "error"
          ? null
          : prev,
      );
    }
  }, [currentDescriptor.id, refreshRemoteListRaw, showError]);

  const handleStartOAuth = useCallback(async () => {
    if (!currentDescriptor.startOAuthFlow) return;
    try {
      await currentDescriptor.startOAuthFlow();
    } catch (err: unknown) {
      showError(
        currentDescriptor.id,
        err instanceof Error
          ? err.message
          : `Failed to initiate ${currentDescriptor.name} login.`,
      );
    }
  }, [currentDescriptor, showError]);

  const handleUpload = useCallback(
    (forceOverwrite = false) => {
      if (!activeWorkspace) return;
      const providerId = currentDescriptor.id;
      const providerName = currentDescriptor.name;
      const adapter = currentAdapter;
      setNotice(null);

      startUploadTransition(async () => {
        try {
          const result = await workspaceSyncService.uploadWorkspace(
            adapter,
            activeWorkspace,
            { forceOverwrite },
          );

          await refreshRemoteListRaw();
          showSuccess(
            providerId,
            result.skippedNoChange
              ? `Workspace "${activeWorkspace.name}" is already up to date on ${providerName}.`
              : `Workspace "${activeWorkspace.name}" synced successfully to ${providerName}!`,
          );
        } catch (err: unknown) {
          if (isCloudStorageError(err) && err.code === "CONFLICT") {
            showError(
              providerId,
              "Conflict detected: remote version changed on another device. Choose Pull Cloud Version or Force Push Local.",
            );
          } else {
            showError(
              providerId,
              err instanceof Error
                ? err.message
                : "Failed to sync workspace to cloud.",
            );
          }
        }
      });
    },
    [
      activeWorkspace,
      currentDescriptor.id,
      currentDescriptor.name,
      currentAdapter,
      refreshRemoteListRaw,
      showSuccess,
      showError,
    ],
  );

  const formatRemoteLabel = useCallback(
    (file: SyncedWorkspaceFileInfo): string => {
      const duplicateNames = getDuplicateWorkspaceNames(remoteFiles);
      if (duplicateNames.has(file.name.trim().toLowerCase())) {
        return `"${file.name}" (#${getShortWorkspaceId(file.workspaceId)})`;
      }
      return `"${file.name}"`;
    },
    [remoteFiles],
  );

  const handleRestore = useCallback(
    async (file: SyncedWorkspaceFileInfo) => {
      const providerId = currentDescriptor.id;
      const providerName = currentDescriptor.name;
      const adapter = currentAdapter;
      const itemKey = getRemoteItemKey(providerId, file.path);

      setNotice(null);

      const isCurrentWorkspace =
        Boolean(activeWorkspace) && activeWorkspace?.id === file.workspaceId;

      let password: string | undefined;
      if (file.isEncrypted) {
        const input = await dialog.prompt({
          title: isCurrentWorkspace
            ? "Pull & Replace Current Workspace"
            : "Decrypt & Restore Workspace",
          message: isCurrentWorkspace
            ? `Enter the Master Password to pull ${formatRemoteLabel(file)} from ${providerName} and replace your current local workspace (a local snapshot is saved first):`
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
          message: `Replace your currently open workspace ${formatRemoteLabel(file)} with the cloud version from ${providerName}? A local safety snapshot will be saved automatically.`,
          confirmText: "Pull & Replace",
          cancelText: "Cancel",
          variant: "warning",
        });
        if (!confirmed) return;
      }

      setRestoringFileKey(itemKey);
      try {
        const restored = await workspaceSyncService.restoreWorkspace(
          adapter,
          file.path,
          { password },
        );
        if (!restored) return;

        await loadLocalSnapshots();
        showSuccess(
          providerId,
          `Workspace "${restored.name}" restored successfully and activated!`,
        );
        onClose();
      } catch (err: unknown) {
        showError(
          providerId,
          err instanceof Error ? err.message : "Failed to restore workspace.",
        );
      } finally {
        setRestoringFileKey((prev) => (prev === itemKey ? null : prev));
      }
    },
    [
      currentDescriptor.id,
      currentDescriptor.name,
      currentAdapter,
      activeWorkspace,
      formatRemoteLabel,
      loadLocalSnapshots,
      showSuccess,
      showError,
      onClose,
    ],
  );

  const handlePullActiveRemote = useCallback(async () => {
    if (!activeWorkspace) return;
    const match = remoteFiles.find((f) => f.workspaceId === activeWorkspace.id);
    if (!match) {
      showError(
        currentDescriptor.id,
        `No remote version found for "${activeWorkspace.name}" on ${currentDescriptor.name}.`,
      );
      return;
    }
    await handleRestore(match);
  }, [
    activeWorkspace,
    remoteFiles,
    currentDescriptor.id,
    currentDescriptor.name,
    showError,
    handleRestore,
  ]);

  const handleRestoreSnapshot = useCallback(
    async (snapshotId: string) => {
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
        showSuccess(
          currentDescriptor.id,
          "Restored workspace from local safety snapshot.",
        );
        onClose();
      } catch (err: unknown) {
        showError(
          currentDescriptor.id,
          err instanceof Error
            ? err.message
            : "Failed to restore local snapshot.",
        );
      }
    },
    [
      activeWorkspace,
      localSnapshots,
      currentDescriptor.id,
      showSuccess,
      showError,
      onClose,
    ],
  );

  const confirmDisconnect = useCallback(
    async (providerId: StorageProviderId, providerName: string) => {
      const confirmed = await dialog.confirm({
        title: `Disconnect ${providerName}`,
        message: `Disconnecting removes the local access token from your browser. Your local workspaces and ${providerName} backups will not be deleted, and Auto-Sync will pause.`,
        confirmText: "Disconnect",
        cancelText: "Cancel",
        variant: "danger",
      });
      if (confirmed) {
        setUserSelectedProvider(providerId);
        await disconnectProvider(providerId);
        invalidateProvider(providerId);
        setNotice((prev) => (prev?.providerId === providerId ? null : prev));
      }
    },
    [disconnectProvider, invalidateProvider],
  );

  const handleProviderConnected = useCallback(
    async (providerId: StorageProviderId, message: string) => {
      setUserSelectedProvider(providerId);
      invalidateProvider(providerId);
      await initCloudStatus();
      showSuccess(providerId, message);
      setActiveTab("sync");
    },
    [invalidateProvider, initCloudStatus, showSuccess],
  );

  const handleDeleteRemote = useCallback(
    async (file: SyncedWorkspaceFileInfo) => {
      const providerId = currentDescriptor.id;
      const providerName = currentDescriptor.name;
      const adapter = currentAdapter;
      const itemKey = getRemoteItemKey(providerId, file.path);

      const isCurrentWorkspace =
        Boolean(activeWorkspace) && activeWorkspace?.id === file.workspaceId;
      const confirmed = await dialog.confirm({
        title: isCurrentWorkspace
          ? "Delete Current Workspace Backup"
          : "Delete Cloud Workspace",
        message: isCurrentWorkspace
          ? `This is the cloud backup for your currently open workspace ${formatRemoteLabel(file)}. Deleting it removes the copy on ${providerName} (your local workspace stays intact). This action cannot be undone.`
          : `Are you sure you want to delete ${formatRemoteLabel(file)} from ${providerName}? This action cannot be undone.`,
        confirmText: isCurrentWorkspace ? "Delete Cloud Backup" : "Delete",
        cancelText: "Cancel",
        variant: "danger",
      });
      if (!confirmed) return;

      setDeletingFileKey(itemKey);
      try {
        await workspaceSyncService.deleteRemoteWorkspace(
          adapter,
          file.path,
          file.workspaceId,
        );
        removeRemoteFile(providerId, file.path);
      } catch (err: unknown) {
        showError(
          providerId,
          err instanceof Error
            ? err.message
            : "Failed to delete remote workspace.",
        );
      } finally {
        setDeletingFileKey((prev) => (prev === itemKey ? null : prev));
      }
    },
    [
      currentDescriptor.id,
      currentDescriptor.name,
      currentAdapter,
      activeWorkspace,
      formatRemoteLabel,
      removeRemoteFile,
      showError,
    ],
  );

  const handleToggleAutoSync = useCallback(
    (enabled: boolean) => {
      updateSettings({
        cloudAutoSyncEnabled: enabled,
        cloudAutoSyncProviderId: enabled
          ? currentDescriptor.id
          : autoSyncProviderId,
      });
    },
    [updateSettings, currentDescriptor.id, autoSyncProviderId],
  );

  const handleChangeAutoSyncInterval = useCallback(
    (sec: number) => {
      updateSettings({ cloudAutoSyncIntervalSec: sec });
    },
    [updateSettings],
  );

  const handleShowServiceInfo = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      await dialog.alert({
        title: `${currentDescriptor.name} Storage Details`,
        message: currentDescriptor.aboutDetails,
        variant: "info",
      });
    },
    [currentDescriptor],
  );

  const openConflictResolver = useCallback(() => {
    setNotice(null);
    setIsConflictResolverOpen(true);
  }, []);

  const closeConflictResolver = useCallback(() => {
    setIsConflictResolverOpen(false);
  }, []);

  const handleConflictResolved = useCallback(
    async (_result: unknown, mergedTabCount: number) => {
      const providerId = currentDescriptor.id;
      const providerName = currentDescriptor.name;
      const wsName = activeWorkspace?.name ?? "Workspace";
      setIsConflictResolverOpen(false);
      await Promise.all([refreshRemoteListRaw(), loadLocalSnapshots()]);
      showSuccess(
        providerId,
        `Conflicts resolved for "${wsName}" (${mergedTabCount} ${mergedTabCount === 1 ? "tab" : "tabs"}) and synced to ${providerName}.`,
      );
    },
    [
      currentDescriptor.id,
      currentDescriptor.name,
      activeWorkspace?.name,
      refreshRemoteListRaw,
      loadLocalSnapshots,
      showSuccess,
    ],
  );

  const matchingRemotePath = useMemo(() => {
    if (!activeWorkspace) return undefined;
    return remoteFiles.find((f) => f.workspaceId === activeWorkspace.id)?.path;
  }, [activeWorkspace, remoteFiles]);

  return {
    registeredProviders,
    providersStatus,
    isCloudStatusInitialized,
    lastInitError,
    clearInitError,
    currentDescriptor,
    isCurrentProviderConnected,
    activeTab,
    setActiveTab,
    selectProvider,
    activeWorkspace,
    isWorkspaceLocked,
    workspaceSyncState,
    isUploading,
    autoSyncEnabled,
    autoSyncIntervalSec,
    autoSyncProviderId,
    localSnapshots,
    visibleNotice,
    clearNotice,
    showError,
    remoteFiles,
    remoteListStatus,
    remoteListError,
    isRefreshingList,
    restoringFileKey,
    deletingFileKey,
    isConflictResolverOpen: isOpen && isConflictResolverOpen,
    matchingRemotePath,
    openConflictResolver,
    closeConflictResolver,
    handleConflictResolved,
    handleRefreshRemoteList,
    handleStartOAuth,
    handleUpload,
    handleRestore,
    handlePullActiveRemote,
    handleRestoreSnapshot,
    handleDeleteRemote,
    confirmDisconnect,
    handleProviderConnected,
    handleToggleAutoSync,
    handleChangeAutoSyncInterval,
    handleShowServiceInfo,
  };
}
