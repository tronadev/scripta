import React, { useEffect, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { useUiStore } from "../store/uiStore";
import { APP_NAME, DOMAIN_MIGRATION } from "../../core/constants/app";
import { isLegacyDomainHost } from "../../features/domain-migration/domainMigrationService";

export const DOMAIN_MIGRATION_CHANGE_EVENT = "scripta:domain-migration-change";

declare global {
  interface Window {
    __mockLegacyDomainHost?: boolean;
  }
}

export interface DomainMigrationButtonProps {
  variant?: "menubar" | "drawer";
  onAfterClick?: () => void;
}

function shouldShowMigrationButton(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.__mockLegacyDomainHost) || isLegacyDomainHost();
}

/**
 * Shortcut button shown only when running on a configured legacy domain
 * (even during the 3-day modal cooldown) so users can reopen the migration dialog anytime.
 * Lazy-loaded to keep domainMigrationService out of the critical bundle.
 */
export const DomainMigrationButton: React.FC<DomainMigrationButtonProps> = ({
  variant = "menubar",
  onAfterClick,
}) => {
  const openModal = useUiStore((s) => s.openModal);
  const [visible, setVisible] = useState<boolean>(() =>
    shouldShowMigrationButton(),
  );

  useEffect(() => {
    const sync = () => {
      setVisible(shouldShowMigrationButton());
    };
    window.addEventListener(DOMAIN_MIGRATION_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener(DOMAIN_MIGRATION_CHANGE_EVENT, sync);
    };
  }, []);

  if (!visible) {
    return null;
  }

  const handleClick = () => {
    onAfterClick?.();
    openModal("domainMigration");
  };

  if (variant === "drawer") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[var(--status-warning-bg)] hover:opacity-90 border border-[var(--status-warning-border)] text-xs font-medium text-[var(--status-warning-text)] transition-opacity cursor-pointer"
      >
        <ArrowRightLeft className="w-4 h-4 shrink-0" />
        <span>Moved to New Domain</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`${APP_NAME} has moved to ${DOMAIN_MIGRATION.TARGET_DISPLAY_HOST}`}
      className="flex items-center gap-1.5 text-xs font-medium text-[var(--status-warning-text)] px-2 py-1 rounded hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
    >
      <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
      <span>New Domain</span>
    </button>
  );
};

export default DomainMigrationButton;
