import React from "react";
import {
  BookOpen,
  Clock,
  Download,
  FileText,
  Info,
  Newspaper,
  Shield,
  Sparkles,
} from "lucide-react";
import { useEditorStore } from "../../../features/tabs/store";
import { useWorkspaceStore } from "../../../features/workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../../features/workspace/hooks/useWorkspaceVault";
import { useUiStore } from "../../store/uiStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { SampleFilesMenuItems } from "../../../features/tabs/components/SampleFilesMenuItems";
import {
  APP_CHANGELOG_URL,
  APP_NAME,
  LEGAL_LINKS,
} from "../../../core/constants/app";

export interface HelpMenuItemsProps {
  /** When false, omits the trailing About item (e.g. when placed at top level in MobileNavigationDrawer). */
  includeAbout?: boolean;
  /** When provided, renders Sample Files as an action item that delegates to an external sheet/dialog instead of an inline submenu. */
  onOpenSampleFiles?: () => void;
}

export const HelpMenuItems: React.FC<HelpMenuItemsProps> = ({
  includeAbout = true,
  onOpenSampleFiles,
}) => {
  const tabs = useEditorStore((s) => s.tabs);
  const createTab = useEditorStore((s) => s.createTab);
  const openModal = useUiStore((s) => s.openModal);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const isWorkspaceLocked = useIsWorkspaceLocked(activeWorkspaceId);

  return (
    <>
      <DropdownMenu.Item
        label="Welcome Guide"
        icon={<BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />}
        onSelect={() => {
          const existing = tabs.find((t) => t.name === "welcome.md");
          if (existing) {
            useEditorStore.getState().setActiveTab(existing.id);
          } else {
            void import("../../../core/data/defaultDocuments").then(
              ({ WELCOME_MD_CONTENT }) => {
                createTab("welcome.md", WELCOME_MD_CONTENT, "markdown");
              },
            );
          }
        }}
      />
      {onOpenSampleFiles ? (
        <DropdownMenu.Item
          label="Sample Files"
          icon={<FileText className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          onSelect={onOpenSampleFiles}
        />
      ) : (
        <DropdownMenu.Sub
          label="Sample Files"
          icon={<FileText className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          alignGutter
        >
          <SampleFilesMenuItems />
        </DropdownMenu.Sub>
      )}
      <DropdownMenu.Item
        label="Install App..."
        icon={<Download className="w-3.5 h-3.5 text-[var(--accent-yellow)]" />}
        onSelect={() => openModal("installApp")}
      />
      <DropdownMenu.Item
        label="Check for Updates..."
        icon={<Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
        onSelect={() => openModal("appUpdate")}
      />
      <DropdownMenu.Item
        label="What's New"
        icon={<Newspaper className="w-3.5 h-3.5 text-[var(--accent)]" />}
        disabled={isWorkspaceLocked}
        title={
          isWorkspaceLocked
            ? "Unlock the active workspace to view What's New"
            : undefined
        }
        onSelect={() => {
          void import("../../../features/settings/services/whatsNewService").then(
            ({ openWhatsNewTab }) => openWhatsNewTab(),
          );
        }}
      />
      <DropdownMenu.Item
        label="View Changelog"
        icon={<Clock className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        onSelect={() =>
          window.open(APP_CHANGELOG_URL, "_blank", "noopener,noreferrer")
        }
      />
      <DropdownMenu.Separator />
      <DropdownMenu.Item
        label="Terms of Service"
        icon={<FileText className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        onSelect={() =>
          window.open(LEGAL_LINKS.TERMS, "_blank", "noopener,noreferrer")
        }
      />
      <DropdownMenu.Item
        label="Privacy Policy"
        icon={<Shield className="w-3.5 h-3.5 text-[var(--accent-purple)]" />}
        onSelect={() =>
          window.open(LEGAL_LINKS.PRIVACY, "_blank", "noopener,noreferrer")
        }
      />
      {includeAbout && (
        <>
          <DropdownMenu.Separator />
          <DropdownMenu.Item
            label={`About ${APP_NAME}...`}
            icon={<Info className="w-3.5 h-3.5 text-[var(--accent)]" />}
            onSelect={() => openModal("about")}
          />
        </>
      )}
    </>
  );
};
