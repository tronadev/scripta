import React from "react";
import {
  BookOpen,
  Clock,
  Download,
  FileText,
  Info,
  Shield,
  Sparkles,
} from "lucide-react";
import { useEditorStore } from "../../../features/tabs/store";
import { useUiStore } from "../../store/uiStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { SampleFilesMenuItems } from "../../../features/editor/components/SampleFilesMenuItems";
import {
  APP_CHANGELOG_URL,
  APP_NAME,
  LEGAL_LINKS,
} from "../../../core/constants/app";
import { WELCOME_MD_CONTENT } from "../../../core/data/defaultDocuments";

export const HelpMenuItems: React.FC = () => {
  const tabs = useEditorStore((s) => s.tabs);
  const createTab = useEditorStore((s) => s.createTab);
  const openModal = useUiStore((s) => s.openModal);

  return (
    <>
      <DropdownMenu.Item
        label="Welcome Guide"
        icon={<BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />}
        onSelect={() => {
          const existing = tabs.find((t) => t.name === "welcome.md");
          if (existing) useEditorStore.getState().setActiveTab(existing.id);
          else createTab("welcome.md", WELCOME_MD_CONTENT, "markdown");
        }}
      />
      <DropdownMenu.Sub
        label="Sample Files"
        icon={<FileText className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
        alignGutter
      >
        <SampleFilesMenuItems />
      </DropdownMenu.Sub>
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
      <DropdownMenu.Separator />
      <DropdownMenu.Item
        label={`About ${APP_NAME}...`}
        icon={<Info className="w-3.5 h-3.5 text-[var(--accent)]" />}
        onSelect={() => openModal("about")}
      />
    </>
  );
};
