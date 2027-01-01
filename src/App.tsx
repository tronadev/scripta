import React, { Suspense, lazy, useEffect, useState, useCallback } from "react";
import { useEditorStore } from "./features/tabs/store";
import { MenuBar } from "./app/layout/MenuBar";
import { MobileAppBar } from "./app/layout/MobileAppBar";
import { Toolbar } from "./features/editor/components/Toolbar";
import { TabBar } from "./features/tabs/components/TabBar";
import { useVerticalTabBarResize } from "./features/tabs/hooks/useVerticalTabBarResize";
import { SplitEditorWorkspace } from "./features/editor/components/SplitEditorWorkspace";
import { useSplitEditorStore } from "./features/editor/store/splitEditorStore";
import { PreviewPanel } from "./features/preview/components/PreviewPanel";
import { StatusBar } from "./features/editor/components/StatusBar";
import { SplitPane } from "./shared/components/SplitPane";
import { SplitResizer } from "./shared/components/SplitResizer";
import { TAB_BAR_WIDTH } from "./core/constants/tabBar";
import { useScriptStore } from "./features/scripts/store/scriptStore";
import { useSettingsStore } from "./features/settings/store/settingsStore";
import { useWorkspaceStore } from "./features/workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "./features/workspace/hooks/useWorkspaceVault";
import { workspaceKeyring } from "./features/workspace/security/workspaceKeyring";
import { workspaceCoordinator } from "./app/coordinators/workspaceCoordinator";
import { initSystemThemeListener } from "./features/settings/services/themeService";
import {
  checkForUpdates,
  shouldPerformAutoCheck,
} from "./features/settings/services/updateService";
import { FileCode2 } from "lucide-react";
import { useDialogStore } from "./shared/dialog/dialogStore";
import { EmptyState } from "./shared/components/EmptyState";
import { InlineBanner } from "./shared/components/InlineBanner";
import {
  ModalFrame,
  ModalLoadingBody,
} from "./shared/components/ModalLoadingFallback";
import { useEditorCommands } from "./features/editor/hooks/useEditorCommands";
import { useGlobalShortcuts } from "./features/editor/hooks/useGlobalShortcuts";
import { useFileDrop } from "./features/editor/hooks/useFileDrop";
import { FileDropOverlay } from "./features/editor/components/FileDropOverlay";
import { useUiStore } from "./app/store/uiStore";
import { useAppCommands } from "./app/commands/useAppCommands";
import { useIsMobileViewport } from "./shared/hooks/useViewportMode";

const MobileNavigationDrawer = lazy(() =>
  import("./app/layout/MobileNavigationDrawer").then((m) => ({
    default: m.MobileNavigationDrawer,
  })),
);
const MobileTabDrawer = lazy(() =>
  import("./features/tabs/components/MobileTabDrawer").then((m) => ({
    default: m.MobileTabDrawer,
  })),
);
const FindReplaceModal = lazy(() =>
  import("./features/editor/components/FindReplaceModal").then((m) => ({
    default: m.FindReplaceModal,
  })),
);
const ExternalFileAlertModal = lazy(() =>
  import("./features/editor/components/ExternalFileAlertModal").then((m) => ({
    default: m.ExternalFileAlertModal,
  })),
);
const ShortcutMapperModal = lazy(() =>
  import("./features/settings/components/ShortcutMapperModal").then((m) => ({
    default: m.ShortcutMapperModal,
  })),
);
const PreferencesModal = lazy(() =>
  import("./features/settings/components/PreferencesModal").then((m) => ({
    default: m.PreferencesModal,
  })),
);
const ScriptManagerModal = lazy(() =>
  import("./features/scripts/components/ScriptManagerModal").then((m) => ({
    default: m.ScriptManagerModal,
  })),
);
const ScriptRunModal = lazy(() =>
  import("./features/scripts/components/ScriptRunModal").then((m) => ({
    default: m.ScriptRunModal,
  })),
);
const AppUpdateModal = lazy(() =>
  import("./features/settings/components/AppUpdateModal").then((m) => ({
    default: m.AppUpdateModal,
  })),
);
const AboutModal = lazy(() =>
  import("./features/settings/components/AboutModal").then((m) => ({
    default: m.AboutModal,
  })),
);
const InstallAppModal = lazy(() =>
  import("./features/settings/components/InstallAppModal").then((m) => ({
    default: m.InstallAppModal,
  })),
);
const CloudSyncModal = lazy(() =>
  import("./features/storage/components/CloudSyncModal").then((m) => ({
    default: m.CloudSyncModal,
  })),
);
const DomainMigrationModal = lazy(() =>
  import("./features/domain-migration/components/DomainMigrationModal").then(
    (m) => ({
      default: m.DomainMigrationModal,
    }),
  ),
);
const WorkspaceInfoModal = lazy(() =>
  import("./features/workspace/components/WorkspaceInfoModal").then((m) => ({
    default: m.WorkspaceInfoModal,
  })),
);
const TabInfoModal = lazy(() =>
  import("./features/tabs/components/TabInfoModal").then((m) => ({
    default: m.TabInfoModal,
  })),
);
const InsertCharacterModal = lazy(() =>
  import("./features/editor/components/InsertCharacterModal").then((m) => ({
    default: m.InsertCharacterModal,
  })),
);
const GoToModal = lazy(() =>
  import("./features/editor/components/GoToModal").then((m) => ({
    default: m.GoToModal,
  })),
);
const LockedWorkspaceView = lazy(
  () => import("./features/workspace/components/LockedWorkspaceView"),
);
const GlobalDialogHost = lazy(() =>
  import("./shared/dialog/GlobalDialogHost").then((m) => ({
    default: m.GlobalDialogHost,
  })),
);

export const App: React.FC = () => {
  const initStore = useEditorStore((s) => s.initStore);
  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const previewMode = useEditorStore((s) => s.previewMode);
  const createTab = useEditorStore((s) => s.createTab);
  const isSearching = useEditorStore((s) => s.isSearching);
  const isMobile = useIsMobileViewport();
  const findReplaceMode = useSettingsStore(
    (s) => s.settings.findReplaceMode ?? "dialog",
  );
  const shouldMountFindDialog = !isMobile && findReplaceMode === "dialog";
  const [hasOpenedSearch, setHasOpenedSearch] = useState(false);
  if (isSearching && shouldMountFindDialog && !hasOpenedSearch) {
    setHasOpenedSearch(true);
  }
  const hasActiveDialog = useDialogStore((s) => s.currentDialog !== null);
  const [hasOpenedDialog, setHasOpenedDialog] = useState(false);
  if (hasActiveDialog && !hasOpenedDialog) {
    setHasOpenedDialog(true);
  }
  const [hasOpenedMobileNav, setHasOpenedMobileNav] = useState(false);
  const [hasOpenedMobileTab, setHasOpenedMobileTab] = useState(false);
  const settings = useSettingsStore((s) => s.settings);
  const previewRatio = settings.previewWidthRatio;
  const setPreviewRatio = useSettingsStore((s) => s.setPreviewRatio);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const tabBarWidth = settings.tabBarWidth ?? TAB_BAR_WIDTH.DEFAULT;
  const handleTabBarWidthChange = useCallback(
    (nextWidth: number) => {
      updateSettings({ tabBarWidth: nextWidth });
    },
    [updateSettings],
  );
  const {
    isDragging: isDraggingTabBar,
    handleMouseDown: handleTabBarMouseDown,
    handleDoubleClick: handleTabBarDoubleClick,
  } = useVerticalTabBarResize({
    position: settings.tabBarPosition,
    width: tabBarWidth,
    onWidthChange: handleTabBarWidthChange,
  });
  const isSplitEditorOpen = useSplitEditorStore((s) => s.isSplitEditorOpen);

  // External file watcher state & actions
  const externalAlert = useEditorStore((s) => s.externalAlert);
  const checkActiveTabExternalChanges = useEditorStore(
    (s) => s.checkActiveTabExternalChanges,
  );
  const handleExternalKeepContent = useEditorStore(
    (s) => s.handleExternalKeepContent,
  );
  const handleExternalCloseTab = useEditorStore(
    (s) => s.handleExternalCloseTab,
  );
  const handleExternalReloadDisk = useEditorStore(
    (s) => s.handleExternalReloadDisk,
  );
  const handleExternalKeepMyChanges = useEditorStore(
    (s) => s.handleExternalKeepMyChanges,
  );
  const clearExternalAlert = useEditorStore((s) => s.clearExternalAlert);

  // Centralized UI modal state
  const openModals = useUiStore((s) => s.openModals);
  if (openModals.mobileNavDrawer && !hasOpenedMobileNav) {
    setHasOpenedMobileNav(true);
  }
  if (openModals.mobileTabDrawer && !hasOpenedMobileTab) {
    setHasOpenedMobileTab(true);
  }
  const preferencesCategory = useUiStore((s) => s.preferencesCategory);
  const insertPickerTab = useUiStore((s) => s.insertPickerTab);
  const tabInfoTabId = useUiStore((s) => s.tabInfoTabId);
  const runningScript = useUiStore((s) => s.runningScript);
  const scriptRunInitialResult = useUiStore((s) => s.scriptRunInitialResult);
  const scriptNotification = useUiStore((s) => s.scriptNotification);
  const openModal = useUiStore((s) => s.openModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const openScriptRunner = useUiStore((s) => s.openScriptRunner);
  const closeScriptRunner = useUiStore((s) => s.closeScriptRunner);
  const clearScriptNotification = useUiStore((s) => s.clearScriptNotification);

  const editorCmds = useEditorCommands();
  const initScriptStore = useScriptStore((s) => s.init);
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const isActiveWorkspaceLocked = useIsWorkspaceLocked(activeWorkspaceId);
  const vaultAutoLockMinutes = settings.vaultAutoLockMinutes ?? 15;

  useEffect(() => {
    workspaceKeyring.setIdleTimeoutMinutes(vaultAutoLockMinutes);
  }, [vaultAutoLockMinutes]);

  const appendDisabledReason = !activeTab
    ? "No active tab is open to append into"
    : activeTab.isLocked
      ? `"${activeTab.name}" is locked (read-only)`
      : activeTab.imageDataUrl
        ? "Cannot append text into an image tab"
        : previewMode === "preview-only"
          ? "Switch to Editor or Split view to append text"
          : undefined;
  const canAppendToActiveTab = !appendDisabledReason;

  const handleInsertDroppedText = useCallback(
    (text: string) => editorCmds.insertText(text),
    [editorCmds],
  );
  const {
    isDragOver,
    isOverTabBar,
    dragTargetZone,
    setDragTargetZone,
    handleDragEnter,
    handleDragOver,
    handleTabBarDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(handleInsertDroppedText, {
    canAppend: canAppendToActiveTab,
  });

  useAppCommands(editorCmds);
  useGlobalShortcuts();

  // Init store, load session, defer cloud sync bootstrap, and check automated updates
  useEffect(() => {
    const cleanupSystemTheme = initSystemThemeListener();
    let disposed = false;
    let disposeCloudSync: (() => void) | null = null;

    const initApp = async () => {
      const { isFreshSession } = await initStore();
      await initScriptStore();
      await workspaceCoordinator.init();

      if (!disposed) {
        const { syncWhatsNewOnLaunch } = await import(
          "./features/settings/services/whatsNewService"
        );
        if (!disposed) {
          await syncWhatsNewOnLaunch({ isFreshSession });
        }
      }

      if (!disposed) {
        const { bootstrapCloudSync } = await import(
          "./features/storage/bootstrap/initCloudSync"
        );
        const cleanup = await bootstrapCloudSync();
        if (disposed) {
          cleanup();
        } else {
          disposeCloudSync = cleanup;
        }
      }

      // Prompt users visiting a legacy domain to migrate safely (lazy-checked to keep critical bundle small)
      if (!disposed) {
        const { shouldShowDomainMigrationPrompt } = await import(
          "./features/domain-migration/domainMigrationService"
        );
        if (!disposed && shouldShowDomainMigrationPrompt()) {
          useUiStore.getState().openModal("domainMigration");
        }
      }

      // Automated update check based on interval settings
      if (!disposed && shouldPerformAutoCheck()) {
        const updateInfo = await checkForUpdates();
        if (!disposed && updateInfo.hasUpdate) {
          useUiStore.getState().openModal("appUpdate");
        }
      }
    };
    void initApp();
    return () => {
      disposed = true;
      disposeCloudSync?.();
      cleanupSystemTheme();
    };
  }, [initStore, initScriptStore]);

  // Retry opening pending What's New tab after unlocking or switching to an unlocked workspace
  useEffect(() => {
    if (isActiveWorkspaceLocked) return;
    let hasPending = false;
    try {
      hasPending = Boolean(
        window.localStorage.getItem("scripta-whats-new-pending"),
      );
    } catch {
      return;
    }
    if (!hasPending) return;

    void import("./features/settings/services/whatsNewService").then(
      ({ flushPendingWhatsNew }) => flushPendingWhatsNew(),
    );
  }, [isActiveWorkspaceLocked, activeWorkspaceId]);

  // External File Watcher: Check for changes on window focus and periodically
  useEffect(() => {
    const onFocus = () => {
      checkActiveTabExternalChanges();
    };

    window.addEventListener("focus", onFocus);
    const intervalId = setInterval(() => {
      checkActiveTabExternalChanges();
    }, 3000);

    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(intervalId);
    };
  }, [checkActiveTabExternalChanges]);

  // Check if active tab supports preview
  const canPreview = activeTab && activeTab.previewType !== "none";
  const tabBarPlaceholderMode = isActiveWorkspaceLocked
    ? "locked"
    : settings.showTabBar
      ? "none"
      : "hidden";

  const showPreview =
    previewMode === "preview-only" ||
    previewMode === "split" ||
    (previewMode === "auto" && Boolean(canPreview));

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
      className="h-full w-full flex flex-col overflow-hidden bg-[var(--bg-app)] relative select-none"
    >
      {/* 1-3. Top Chrome (acts as quick "Open as New Tab" drop zone when TabBar is on top) */}
      <div
        onDragOver={
          settings.tabBarPosition === "top" ? handleTabBarDragOver : undefined
        }
        onDrop={
          settings.tabBarPosition === "top"
            ? (e) => void handleDrop(e, "open")
            : undefined
        }
        className={`shrink-0 transition-shadow ${
          settings.tabBarPosition === "top" &&
          isDragOver &&
          isOverTabBar &&
          !isActiveWorkspaceLocked
            ? "ring-2 ring-inset ring-[var(--accent)] bg-[var(--accent)]/10 relative z-20"
            : ""
        }`}
      >
        <MenuBar />
        <MobileAppBar />

        {settings.showToolbar && <Toolbar />}

        {settings.tabBarPosition === "top" && (
          <div className="hidden md:block">
            <TabBar
              orientation="horizontal"
              workspaceMenuAlign="right"
              placeholderMode={tabBarPlaceholderMode}
            />
          </div>
        )}
      </div>

      {/* 4. Outer Content Container */}
      <div className="flex-1 flex overflow-hidden relative">
        {settings.tabBarPosition === "left" && !isMobile && (
          <>
            <div
              onDragOver={handleTabBarDragOver}
              onDrop={(e) => void handleDrop(e, "open")}
              style={{
                width: `${tabBarWidth}px`,
                minWidth: `${TAB_BAR_WIDTH.MIN}px`,
                maxWidth: `min(${TAB_BAR_WIDTH.MAX}px, ${TAB_BAR_WIDTH.MAX_VIEWPORT_RATIO * 100}vw)`,
              }}
              className={`h-full shrink-0 overflow-hidden transition-shadow ${
                isDragOver && isOverTabBar && !isActiveWorkspaceLocked
                  ? "ring-2 ring-inset ring-[var(--accent)] bg-[var(--accent)]/10"
                  : ""
              }`}
            >
              <TabBar
                orientation="vertical"
                workspaceMenuAlign="left"
                placeholderMode={tabBarPlaceholderMode}
              />
            </div>
            <SplitResizer
              onMouseDown={handleTabBarMouseDown}
              onDoubleClick={handleTabBarDoubleClick}
              isDragging={isDraggingTabBar}
              title="Drag to resize tab bar (double-click to reset)"
            />
          </>
        )}

        <main className="flex-1 overflow-hidden relative">
          {isActiveWorkspaceLocked && activeWorkspace ? (
            <Suspense fallback={null}>
              <LockedWorkspaceView workspace={activeWorkspace} />
            </Suspense>
          ) : activeTab ? (
            <SplitPane
              left={<SplitEditorWorkspace activeTab={activeTab} />}
              right={<PreviewPanel tab={activeTab} />}
              previewMode={isSplitEditorOpen ? "editor-only" : previewMode}
              showPreview={Boolean(showPreview) && !isSplitEditorOpen}
              initialRatio={previewRatio}
              onRatioChange={setPreviewRatio}
            />
          ) : (
            <EmptyState
              icon={<FileCode2 className="w-10 h-10 stroke-[1.25]" />}
              title="No files open"
              description="Create a new document or open a file from disk to start editing."
              actions={
                <button
                  type="button"
                  onClick={() => createTab()}
                  className="px-3.5 py-1.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] rounded text-xs text-[var(--text-main)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
                >
                  Create New File (Alt+N)
                </button>
              }
            />
          )}

          <Suspense fallback={null}>
            {externalAlert && (
              <ExternalFileAlertModal
                alert={externalAlert}
                onClose={clearExternalAlert}
                onKeepContent={handleExternalKeepContent}
                onCloseTab={handleExternalCloseTab}
                onReloadDisk={handleExternalReloadDisk}
                onKeepMyChanges={handleExternalKeepMyChanges}
              />
            )}

            {openModals.shortcutMapper && (
              <ModalFrame
                onClose={() => closeModal("shortcutMapper")}
                maxWidthClass="max-w-3xl"
              >
                <Suspense
                  fallback={
                    <ModalLoadingBody
                      title="Shortcut Mapper"
                      variant="list"
                      onClose={() => closeModal("shortcutMapper")}
                    />
                  }
                >
                  <ShortcutMapperModal
                    isOpen={true}
                    onClose={() => closeModal("shortcutMapper")}
                  />
                </Suspense>
              </ModalFrame>
            )}

            {openModals.preferences && (
              <ModalFrame
                onClose={() => closeModal("preferences")}
                maxWidthClass="max-w-3xl"
              >
                <Suspense
                  fallback={
                    <ModalLoadingBody
                      title="Preferences"
                      variant="sidebar"
                      onClose={() => closeModal("preferences")}
                    />
                  }
                >
                  <PreferencesModal
                    isOpen={true}
                    onClose={() => closeModal("preferences")}
                    initialCategory={preferencesCategory}
                    onOpenShortcutMapper={() => {
                      closeModal("preferences");
                      openModal("shortcutMapper");
                    }}
                    onOpenUpdateModal={() => openModal("appUpdate")}
                  />
                </Suspense>
              </ModalFrame>
            )}

            {openModals.appUpdate && (
              <AppUpdateModal
                isOpen={true}
                onClose={() => closeModal("appUpdate")}
              />
            )}

            {openModals.about && (
              <AboutModal
                isOpen={true}
                onClose={() => closeModal("about")}
                onOpenUpdateModal={() => openModal("appUpdate")}
              />
            )}

            {openModals.installApp && (
              <InstallAppModal
                isOpen={true}
                onClose={() => closeModal("installApp")}
              />
            )}

            {openModals.cloudSync && (
              <CloudSyncModal
                isOpen={true}
                onClose={() => closeModal("cloudSync")}
              />
            )}

            {openModals.domainMigration && (
              <DomainMigrationModal
                isOpen={true}
                onClose={() => closeModal("domainMigration")}
                onOpenCloudSync={() => openModal("cloudSync")}
              />
            )}

            {openModals.workspaceInfo && (
              <WorkspaceInfoModal
                isOpen={true}
                onClose={() => closeModal("workspaceInfo")}
                onOpenCloudSync={() => openModal("cloudSync")}
              />
            )}

            {openModals.tabInfo && (
              <TabInfoModal
                isOpen={true}
                tab={
                  (tabInfoTabId
                    ? tabs.find((t) => t.id === tabInfoTabId)
                    : null) ??
                  activeTab ??
                  null
                }
                onClose={() => closeModal("tabInfo")}
              />
            )}

            {openModals.scriptManager && (
              <ScriptManagerModal
                isOpen={true}
                onClose={() => closeModal("scriptManager")}
                onRunScript={(script) => {
                  closeModal("scriptManager");
                  openScriptRunner(script);
                }}
              />
            )}

            {runningScript && (
              <ScriptRunModal
                script={runningScript}
                isOpen={true}
                initialResult={scriptRunInitialResult}
                onClose={closeScriptRunner}
              />
            )}

            {openModals.insertCharacter && (
              <ModalFrame
                onClose={() => closeModal("insertCharacter")}
                maxWidthClass="max-w-4xl"
              >
                <Suspense
                  fallback={
                    <ModalLoadingBody
                      title={
                        insertPickerTab === "emoticons"
                          ? "Insert Emoticon"
                          : "Insert Character"
                      }
                      variant="list"
                      onClose={() => closeModal("insertCharacter")}
                    />
                  }
                >
                  <InsertCharacterModal
                    isOpen={true}
                    initialTab={insertPickerTab}
                    onClose={() => closeModal("insertCharacter")}
                    onInsert={(char) => editorCmds.insertText(char)}
                  />
                </Suspense>
              </ModalFrame>
            )}

            {openModals.goTo && (
              <GoToModal
                isOpen={true}
                onClose={() => closeModal("goTo")}
                navigator={editorCmds}
              />
            )}
          </Suspense>

          {isDragOver && !isActiveWorkspaceLocked && !isOverTabBar && (
            <FileDropOverlay
              activeFileName={activeTab?.name}
              canAppend={canAppendToActiveTab}
              appendDisabledReason={appendDisabledReason}
              dragTargetZone={dragTargetZone}
              onSelectZone={setDragTargetZone}
              onDropZone={(e, zone) => void handleDrop(e, zone)}
            />
          )}
        </main>

        {settings.tabBarPosition === "right" && !isMobile && (
          <>
            <SplitResizer
              onMouseDown={handleTabBarMouseDown}
              onDoubleClick={handleTabBarDoubleClick}
              isDragging={isDraggingTabBar}
              title="Drag to resize tab bar (double-click to reset)"
            />
            <div
              onDragOver={handleTabBarDragOver}
              onDrop={(e) => void handleDrop(e, "open")}
              style={{
                width: `${tabBarWidth}px`,
                minWidth: `${TAB_BAR_WIDTH.MIN}px`,
                maxWidth: `min(${TAB_BAR_WIDTH.MAX}px, ${TAB_BAR_WIDTH.MAX_VIEWPORT_RATIO * 100}vw)`,
              }}
              className={`h-full shrink-0 overflow-hidden transition-shadow ${
                isDragOver && isOverTabBar && !isActiveWorkspaceLocked
                  ? "ring-2 ring-inset ring-[var(--accent)] bg-[var(--accent)]/10"
                  : ""
              }`}
            >
              <TabBar
                orientation="vertical"
                workspaceMenuAlign="right"
                placeholderMode={tabBarPlaceholderMode}
              />
            </div>
          </>
        )}
      </div>

      {settings.showStatusBar && <StatusBar />}

      {scriptNotification && (
        <div className="fixed bottom-9 right-4 z-50 max-w-md shadow-lg">
          <InlineBanner
            message={scriptNotification.message}
            variant={scriptNotification.variant}
            autoDismissMs={4000}
            onDismiss={clearScriptNotification}
          />
        </div>
      )}

      <Suspense fallback={null}>
        {hasOpenedSearch && shouldMountFindDialog && <FindReplaceModal />}
        {hasOpenedDialog && <GlobalDialogHost />}
        {hasOpenedMobileNav && (
          <MobileNavigationDrawer
            isOpen={Boolean(openModals.mobileNavDrawer)}
            onClose={() => closeModal("mobileNavDrawer")}
          />
        )}
        {hasOpenedMobileTab && (
          <MobileTabDrawer
            isOpen={Boolean(openModals.mobileTabDrawer)}
            onClose={() => closeModal("mobileTabDrawer")}
          />
        )}
      </Suspense>
    </div>
  );
};
export default App;
