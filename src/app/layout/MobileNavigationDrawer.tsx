import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Binary,
  ChevronRight,
  Code2,
  Edit3,
  Eye,
  FileText,
  Heart,
  HelpCircle,
  Info,
  Keyboard,
  Settings as SettingsIcon,
  Terminal,
  X,
} from "lucide-react";
import { useWorkspaceStore } from "../../features/workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../features/workspace/hooks/useWorkspaceVault";
import { useUiStore } from "../store/uiStore";
import { APP_NAME, APP_TITLE } from "../../core/constants/app";
import { SideDrawer } from "../../shared/components/SideDrawer";
import { DropdownMenu } from "../../shared/components/DropdownMenu";
import { MobilePopupSurface } from "../../shared/components/dropdown/MobilePopupSurface";
import { SampleFilesMenuItems } from "../../features/tabs/components/SampleFilesMenuItems";
import { useEditorCommands } from "../../features/editor/hooks/useEditorCommands";
import { FileMenuItems } from "./menus/FileMenu";
import { EditMenuItems } from "./menus/EditMenu";
import { ViewMenuItems } from "./menus/ViewMenu";
import { ScriptsMenuItems } from "./menus/ScriptsMenu";
import { EncodingMenuItems } from "../../features/tabs/components/EncodingMenuItems";
import { LanguageMenuItems } from "./menus/LanguageMenuItems";
import { HelpMenuItems } from "./menus/HelpMenuItems";
import { DonateMenuItems } from "./DonateMenuItems";

const InstallAppButton = lazy(() => import("./InstallAppButton"));
const DomainMigrationButton = lazy(() => import("./DomainMigrationButton"));

export interface MobileNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type DrillDownSectionId =
  | "file"
  | "edit"
  | "view"
  | "scripts"
  | "encoding"
  | "syntax";

interface DrillDownSection {
  id: DrillDownSectionId;
  label: string;
  icon: React.ReactNode;
  alignGutter?: boolean;
  disabled?: boolean;
  render: () => React.ReactNode;
}

/**
 * Left Navigation Drawer for mobile viewports (`< 768px`).
 * Lazy-loaded from `App.tsx`; reuses 100% of desktop `*MenuItems` through `DropdownMenu.Surface`.
 * Primary menus use in-drawer drill-down (`← Back`); short utility groups use inline exclusive accordions.
 */
export const MobileNavigationDrawer: React.FC<MobileNavigationDrawerProps> = ({
  isOpen,
  onClose,
}) => {
  const editorCmds = useEditorCommands();
  const openModal = useUiStore((s) => s.openModal);
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspace?.id);

  const [activeSectionId, setActiveSectionId] =
    useState<DrillDownSectionId | null>(null);
  const [isSampleFilesOpen, setIsSampleFilesOpen] = useState(false);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setActiveSectionId(null);
    }
  }

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeSectionId]);

  const sections: DrillDownSection[] = [
    {
      id: "file",
      label: "File",
      icon: <FileText className="w-4 h-4 text-[var(--accent)]" />,
      alignGutter: true,
      render: () => <FileMenuItems editorCmds={editorCmds} />,
    },
    {
      id: "edit",
      label: "Edit",
      icon: <Edit3 className="w-4 h-4 text-[var(--accent-blue)]" />,
      disabled: isWorkspaceLocked,
      render: () => <EditMenuItems editorCmds={editorCmds} />,
    },
    {
      id: "view",
      label: "View",
      icon: <Eye className="w-4 h-4 text-[var(--accent-purple)]" />,
      alignGutter: true,
      disabled: isWorkspaceLocked,
      render: () => <ViewMenuItems editorCmds={editorCmds} hideTabBarToggle />,
    },
    {
      id: "scripts",
      label: "Scripts",
      icon: <Terminal className="w-4 h-4 text-[var(--accent-yellow)]" />,
      disabled: isWorkspaceLocked,
      render: () => <ScriptsMenuItems />,
    },
    {
      id: "encoding",
      label: "Encoding",
      icon: <Binary className="w-4 h-4 text-[var(--text-muted)]" />,
      alignGutter: true,
      disabled: isWorkspaceLocked,
      render: () => <EncodingMenuItems />,
    },
    {
      id: "syntax",
      label: "Syntax",
      icon: <Code2 className="w-4 h-4 text-[var(--accent-blue)]" />,
      disabled: isWorkspaceLocked,
      render: () => <LanguageMenuItems />,
    },
  ];

  const activeSection = activeSectionId
    ? sections.find((s) => s.id === activeSectionId) ?? null
    : null;

  const handleClose = () => {
    setActiveSectionId(null);
    onClose();
  };

  const renderDrillDownTrigger = (section: DrillDownSection) => (
    <button
      key={section.id}
      type="button"
      role="menuitem"
      aria-haspopup="menu"
      disabled={section.disabled}
      onClick={() => {
        if (!section.disabled) setActiveSectionId(section.id);
      }}
      className={`w-full flex items-center justify-between px-4 py-2.5 min-h-[40px] text-[0.8125rem] text-left transition-colors select-none border-l-2 border-transparent ${
        section.disabled
          ? "opacity-40 cursor-not-allowed text-[var(--text-muted)]"
          : "text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] active:bg-[var(--bg-tab-hover)] cursor-pointer"
      }`}
    >
      <div className="flex items-center gap-2.5 truncate">
        <span className="w-4 h-4 flex items-center justify-center shrink-0">
          {section.icon}
        </span>
        <span className="truncate font-medium">{section.label}</span>
      </div>
      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
    </button>
  );

  const header = (
    <div className="bg-[var(--bg-surface)] border-b border-[var(--border-color)]">
      <div className="flex items-center justify-between gap-2 px-3.5 h-12">
        {activeSection ? (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveSectionId(null)}
              aria-label="Back to menu"
              className="w-8 h-8 -ml-1 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="w-4 h-4 flex items-center justify-center shrink-0">
              {activeSection.icon}
            </span>
            <span className="font-semibold text-sm text-[var(--text-highlight)] truncate">
              {activeSection.label}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/icon.svg"
              alt=""
              aria-hidden="true"
              className="w-5 h-5 shrink-0"
            />
            <span className="font-semibold text-sm text-[var(--text-highlight)] truncate">
              {APP_TITLE}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close navigation menu"
          className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const footer = (
    <Suspense fallback={null}>
      <div className="px-3 py-2.5 border-t border-[var(--border-color)] bg-[var(--bg-surface)] flex flex-col gap-2 empty:hidden">
        <DomainMigrationButton variant="drawer" onAfterClick={handleClose} />
        <InstallAppButton variant="drawer" onAfterClick={handleClose} />
      </div>
    </Suspense>
  );

  return (
    <>
      <SideDrawer
        isOpen={isOpen}
        onClose={handleClose}
        side="left"
        ariaLabel="Navigation menu"
        header={header}
        footer={footer}
        swipeContent={true}
      >
      <div
        ref={scrollContainerRef}
        role="menu"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-1.5 scrollbar-thin"
      >
        {activeSection ? (
          <div key={activeSection.id} className="animate-fade-in">
            <DropdownMenu.Surface
              onClose={handleClose}
              alignGutter={activeSection.alignGutter}
            >
              {activeSection.render()}
            </DropdownMenu.Surface>
          </div>
        ) : (
          <DropdownMenu.Surface onClose={handleClose} alignGutter>
            {sections.slice(0, 4).map(renderDrillDownTrigger)}

            <DropdownMenu.Separator />

            {sections.slice(4).map(renderDrillDownTrigger)}

            <DropdownMenu.Separator />

            <DropdownMenu.Item
              label="Preferences..."
              icon={<SettingsIcon className="w-4 h-4 text-[var(--accent)]" />}
              commandId="settings.preferences"
              onSelect={() => openModal("preferences")}
            />

            <DropdownMenu.Item
              label="Shortcut Mapper..."
              icon={<Keyboard className="w-4 h-4 text-[var(--accent-blue)]" />}
              commandId="settings.shortcutMapper"
              onSelect={() => openModal("shortcutMapper")}
            />

            <DropdownMenu.Separator />

            <DropdownMenu.Item
              label={`About ${APP_NAME}...`}
              icon={<Info className="w-4 h-4 text-[var(--accent)]" />}
              onSelect={() => openModal("about")}
            />

            <DropdownMenu.Sub
              label="Donate"
              icon={
                <Heart className="w-4 h-4 text-[var(--accent-red)] fill-[var(--accent-red)]/20" />
              }
              alignGutter
            >
              <DonateMenuItems />
            </DropdownMenu.Sub>

            <DropdownMenu.Sub
              label="Help"
              icon={<HelpCircle className="w-4 h-4 text-[var(--accent)]" />}
              alignGutter
            >
              <HelpMenuItems
                includeAbout={false}
                onOpenSampleFiles={() => setIsSampleFilesOpen(true)}
              />
            </DropdownMenu.Sub>
          </DropdownMenu.Surface>
        )}
      </div>

      </SideDrawer>

      {createPortal(
        <MobilePopupSurface
          isOpen={isSampleFilesOpen}
          variant="sheet"
          title="Sample Files"
          onClose={() => setIsSampleFilesOpen(false)}
        >
          <DropdownMenu.Surface
            onClose={() => setIsSampleFilesOpen(false)}
            alignGutter
          >
            <SampleFilesMenuItems />
          </DropdownMenu.Surface>
        </MobilePopupSurface>,
        document.body,
      )}
    </>
  );
};

export default MobileNavigationDrawer;
