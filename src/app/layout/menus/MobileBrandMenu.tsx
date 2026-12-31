import React from "react";
import {
  Binary,
  ChevronDown,
  Code2,
  Heart,
  HelpCircle,
  Keyboard,
  Settings as SettingsIcon,
} from "lucide-react";
import { useUiStore } from "../../store/uiStore";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { DonateMenuItems } from "../DonateMenuItems";
import { EncodingMenuItems } from "../../../features/tabs/components/EncodingMenuItems";
import { LanguageMenuItems } from "./LanguageMenuItems";
import { HelpMenuItems } from "./HelpMenuItems";
import { APP_TITLE } from "../../../core/constants/app";

export const MobileBrandMenu: React.FC = () => {
  const openModal = useUiStore((s) => s.openModal);

  return (
    <div className="md:hidden shrink-0">
      <DropdownMenu
        mobilePresentation="sheet"
        mobileTitle={APP_TITLE}
        align="right"
        trigger={
          <button
            type="button"
            className="flex items-center gap-1 text-[0.6875rem] px-2 py-0.5 bg-[var(--bg-surface)] text-[var(--accent)] rounded-xs border border-[var(--border-color)] font-medium shrink-0 whitespace-nowrap active:scale-95 transition-transform"
          >
            <img
              src="/icon.svg"
              alt=""
              aria-hidden="true"
              className="w-3.5 h-3.5 shrink-0"
            />
            <span>{APP_TITLE}</span>
            <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
          </button>
        }
      >
        <DropdownMenu.Item
          label="Preferences..."
          icon={<SettingsIcon className="w-3.5 h-3.5 text-[var(--accent)]" />}
          commandId="settings.preferences"
          onSelect={() => openModal("preferences")}
        />
        <DropdownMenu.Item
          label="Shortcut Mapper..."
          icon={<Keyboard className="w-3.5 h-3.5 text-[var(--accent-blue)]" />}
          commandId="settings.shortcutMapper"
          onSelect={() => openModal("shortcutMapper")}
        />

        <DropdownMenu.Separator />

        <DropdownMenu.Sub
          label="Encoding"
          icon={<Binary className="w-3.5 h-3.5" />}
          alignGutter
        >
          <EncodingMenuItems />
        </DropdownMenu.Sub>

        <DropdownMenu.Sub
          label="Syntax"
          icon={<Code2 className="w-3.5 h-3.5" />}
        >
          <LanguageMenuItems />
        </DropdownMenu.Sub>

        <DropdownMenu.Separator />

        <DropdownMenu.Sub
          label="Help & About"
          icon={<HelpCircle className="w-3.5 h-3.5 text-[var(--accent)]" />}
          alignGutter
        >
          <HelpMenuItems />
        </DropdownMenu.Sub>

        <DropdownMenu.Sub
          label="Donate"
          icon={
            <Heart className="w-3.5 h-3.5 text-[var(--accent-red)] fill-[var(--accent-red)]/20" />
          }
          alignGutter
        >
          <DonateMenuItems />
        </DropdownMenu.Sub>
      </DropdownMenu>
    </div>
  );
};
