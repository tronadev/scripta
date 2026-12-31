import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useUiStore } from "../store/uiStore";
import { APP_NAME } from "../../core/constants/app";
import {
  canTriggerNativePrompt,
  isRunningStandalone,
  subscribeInstallPrompt,
} from "../../features/settings/services/pwaInstallService";

export interface InstallAppButtonProps {
  variant?: "menubar" | "drawer";
  onAfterClick?: () => void;
}

/**
 * Shortcut button shown only when the browser exposes a native
 * PWA install prompt and the app is not already running standalone.
 * Lazy-loaded to keep pwaInstallService out of the critical bundle.
 */
export const InstallAppButton: React.FC<InstallAppButtonProps> = ({
  variant = "menubar",
  onAfterClick,
}) => {
  const openModal = useUiStore((s) => s.openModal);
  const [canPrompt, setCanPrompt] = useState(() => canTriggerNativePrompt());
  const isStandalone = isRunningStandalone();

  useEffect(() => {
    return subscribeInstallPrompt((can) => {
      setCanPrompt(can);
    });
  }, []);

  if (isStandalone || !canPrompt) {
    return null;
  }

  const handleClick = () => {
    onAfterClick?.();
    openModal("installApp");
  };

  if (variant === "drawer") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[var(--accent)]/12 hover:bg-[var(--accent)]/20 border border-[var(--accent)]/30 text-xs font-medium text-[var(--accent)] transition-colors cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install {APP_NAME} App</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`Install ${APP_NAME} App`}
      className="flex items-center gap-1.5 text-xs text-[var(--text-main)]/85 hover:text-[var(--text-highlight)] px-2 py-1 rounded hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
    >
      <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
      <span>Install</span>
    </button>
  );
};

export default InstallAppButton;
