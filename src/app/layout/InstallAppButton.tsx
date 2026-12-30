import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useUiStore } from "../store/uiStore";
import { APP_NAME } from "../../core/constants/app";
import {
  canTriggerNativePrompt,
  isRunningStandalone,
  subscribeInstallPrompt,
} from "../../features/settings/services/pwaInstallService";

/**
 * Titlebar shortcut button shown only when the browser exposes a native
 * PWA install prompt and the app is not already running standalone.
 * Lazy-loaded from MenuBar to keep pwaInstallService out of the critical bundle.
 */
export const InstallAppButton: React.FC = () => {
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

  return (
    <button
      type="button"
      onClick={() => openModal("installApp")}
      title={`Install ${APP_NAME} App`}
      className="hidden md:flex items-center gap-1.5 text-xs text-[var(--text-main)]/85 hover:text-[var(--text-highlight)] px-2 py-1 rounded hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
    >
      <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
      <span>Install</span>
    </button>
  );
};

export default InstallAppButton;
