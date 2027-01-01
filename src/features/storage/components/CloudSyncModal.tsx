import React, { lazy, Suspense } from "react";
import { Cloud, Info, ChevronDown, RefreshCw, KeyRound } from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { SegmentedControl } from "../../../shared/components/SegmentedControl";
import { MODAL_LAYOUT } from "../../../shared/constants/modal";
import { useUiStore } from "../../../app/store/uiStore";
import {
  useCloudSyncController,
  type CloudSyncTab,
} from "../hooks/useCloudSyncController";
import { ProviderConnectionView } from "./providers/ProviderConnectionView";
import { SyncUploadPanel } from "./cloud-sync/SyncUploadPanel";
import { RemoteWorkspaceList } from "./cloud-sync/RemoteWorkspaceList";

const ConflictResolverModal = lazy(() =>
  import("./cloud-sync/ConflictResolverModal").then((m) => ({
    default: m.ConflictResolverModal,
  })),
);

const TAB_OPTIONS = [
  { value: "sync" as const, label: "Sync Current" },
  { value: "restore" as const, label: "Cloud List" },
  { value: "settings" as const, label: "Connection" },
];

const NAV_ITEMS: Array<{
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

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
}) => {
  const controller = useCloudSyncController({ isOpen, onClose });

  if (!isOpen) return null;

  const {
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
    isConflictResolverOpen,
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
  } = controller;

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
            closeOnSelect={true}
            onSelect={() => selectProvider(provider.id)}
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
      {visibleNotice && (
        <div className="mb-3">
          <InlineBanner
            message={visibleNotice.message}
            variant={visibleNotice.variant}
            onDismiss={clearNotice}
            autoDismissMs={visibleNotice.variant === "success" ? 6000 : undefined}
          />
        </div>
      )}
    </>
  );

  const activeContent = !isCloudStatusInitialized ? (
    <div
      role="status"
      className="h-full min-h-[12rem] flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]"
    >
      <RefreshCw className="w-4 h-4 animate-spin" />
      <span>Checking provider connection...</span>
    </div>
  ) : (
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
          onChangeAutoSyncInterval={handleChangeAutoSyncInterval}
          onUpload={handleUpload}
          onUnlockWorkspace={onClose}
          onPullRemote={() => void handlePullActiveRemote()}
          onOpenConflictResolver={openConflictResolver}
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
          provider={currentDescriptor}
          isCurrentProviderConnected={isCurrentProviderConnected}
          remoteFiles={remoteFiles}
          listStatus={remoteListStatus}
          listError={remoteListError}
          isRefreshing={isRefreshingList}
          activeWorkspaceId={activeWorkspace?.id ?? null}
          restoringFileKey={restoringFileKey}
          deletingFileKey={deletingFileKey}
          onRefresh={() => void handleRefreshRemoteList()}
          onRestore={(file) => void handleRestore(file)}
          onDelete={(file) => void handleDeleteRemote(file)}
          onOpenSettings={() => setActiveTab("settings")}
          onStartOAuth={
            currentDescriptor.startOAuthFlow
              ? () => void handleStartOAuth()
              : undefined
          }
        />
      )}

      {activeTab === "settings" && (
        <div className="pt-1">
          <ProviderConnectionView
            providerId={currentDescriptor.id}
            providerStatus={providersStatus[currentDescriptor.id]}
            isConnected={isCurrentProviderConnected}
            onStartOAuth={() => void handleStartOAuth()}
            onConnected={handleProviderConnected}
            onError={showError}
            onDisconnect={(id, name) => void confirmDisconnect(id, name)}
          />
        </div>
      )}
    </>
  );

  const connectionStatusLabel = !isCloudStatusInitialized
    ? "Checking..."
    : isCurrentProviderConnected
      ? "Connected"
      : "Not connected";

  return (
    <>
      <ModalWrapper
        isOpen={isOpen}
        onClose={isConflictResolverOpen ? () => {} : onClose}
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
            {NAV_ITEMS.map((item) => {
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
                  !isCloudStatusInitialized
                    ? "bg-[var(--text-subtle)] animate-pulse"
                    : isCurrentProviderConnected
                      ? "bg-[var(--accent)]"
                      : "bg-[var(--text-subtle)]"
                }`}
              />
              <span>{connectionStatusLabel}</span>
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

      {isConflictResolverOpen && activeWorkspace && (
        <Suspense fallback={null}>
          <ConflictResolverModal
            isOpen={isConflictResolverOpen}
            onClose={closeConflictResolver}
            provider={currentDescriptor}
            workspace={activeWorkspace}
            remotePath={matchingRemotePath}
            onResolved={(result, mergedTabCount) =>
              void handleConflictResolved(result, mergedTabCount)
            }
          />
        </Suspense>
      )}
    </>
  );
};
