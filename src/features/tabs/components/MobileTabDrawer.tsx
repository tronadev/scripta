import React from "react";
import { Info, PanelRight, Plus, X } from "lucide-react";
import { useEditorStore } from "../store";
import { useUiStore } from "../../../app/store/uiStore";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../workspace/hooks/useWorkspaceVault";
import { SideDrawer } from "../../../shared/components/SideDrawer";
import { WorkspaceSwitcherPill } from "../../workspace/components/WorkspaceSwitcherPill";
import { TabBar } from "./TabBar";

interface MobileTabDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Right-side Tab Drawer for mobile viewports (`< 768px`).
 * Forces vertical `TabBar` layout; swipe-to-dismiss is header-only (`swipeContent={false}`)
 * so horizontal drag-to-ungroup gestures inside `@dnd-kit` work without interference.
 */
export const MobileTabDrawer: React.FC<MobileTabDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const tabsCount = useEditorStore((s) => s.tabs.length);
  const createTab = useEditorStore((s) => s.createTab);
  const openModal = useUiStore((s) => s.openModal);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspaceId);

  const header = (
    <div className="flex items-center justify-between gap-2 px-3.5 h-12 border-b border-[var(--border-color)] bg-[var(--bg-surface)]">
      <div className="flex items-center gap-2 min-w-0">
        <PanelRight className="w-4 h-4 text-[var(--accent)] shrink-0" />
        <span className="font-semibold text-sm text-[var(--text-highlight)] truncate">
          Open Tabs
        </span>
        <span className="px-1.5 py-0.5 rounded text-[0.6875rem] font-mono bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)] shrink-0">
          {tabsCount}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {!isWorkspaceLocked && (
          <button
            type="button"
            onClick={() => {
              createTab();
              onClose();
            }}
            aria-label="New Tab"
            title="New Tab"
            className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--accent)] hover:bg-[var(--accent)]/15 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tabs drawer"
          title="Close Drawer"
          className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const footer = (
    <div className="px-2 py-2 border-t border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center gap-1">
      <div className="flex-1 min-w-0">
        <WorkspaceSwitcherPill variant="block" align="right" />
      </div>
      <span
        aria-hidden="true"
        className="w-px h-4 bg-[var(--border-subtle)] shrink-0"
      />
      <button
        type="button"
        onClick={() => {
          onClose();
          openModal("workspaceInfo");
        }}
        aria-label="Workspace Information"
        title="Workspace Information"
        className="w-9 h-9 md:w-7 md:h-8 flex items-center justify-center rounded-sm text-[var(--accent-blue)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0"
      >
        <Info className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <SideDrawer
      isOpen={isOpen}
      onClose={onClose}
      side="right"
      ariaLabel="Open tabs"
      header={header}
      footer={footer}
      widthClassName="w-72 max-w-[85vw]"
      swipeContent={false}
    >
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <TabBar
          orientation="vertical"
          onTabClick={onClose}
          showWorkspaceSwitcher={false}
          placeholderMode={isWorkspaceLocked ? "locked" : "none"}
        />
      </div>
    </SideDrawer>
  );
};
