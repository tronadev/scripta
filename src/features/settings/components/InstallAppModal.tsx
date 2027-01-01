import React, { useState, useEffect } from "react";
import {
  Download,
  CheckCircle2,
  Share,
  PlusSquare,
  Monitor,
  WifiOff,
  Zap,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { APP_NAME } from "../../../core/constants/app";
import {
  isRunningStandalone,
  getPlatformInfo,
  canTriggerNativePrompt,
  triggerNativeInstallPrompt,
  subscribeInstallPrompt,
} from "../services/pwaInstallService";

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [canPrompt, setCanPrompt] = useState(() => canTriggerNativePrompt());
  const [isInstalling, setIsInstalling] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);
  const [manualGuideRequested, setManualGuideRequested] = useState(false);
  const isStandalone = isRunningStandalone();
  const platform = getPlatformInfo();

  useEffect(() => {
    const unsub = subscribeInstallPrompt((can) => {
      setCanPrompt(can);
    });
    return unsub;
  }, []);

  const handleInstallClick = async () => {
    setIsInstalling(true);
    try {
      const result = await triggerNativeInstallPrompt();
      if (result.success) {
        setInstallSuccess(true);
        setTimeout(() => {
          onClose();
        }, 1500);
      } else if (result.outcome === "unavailable") {
        // If native prompt is unavailable or blocked by browser policy, show manual steps immediately
        setManualGuideRequested(true);
      }
    } finally {
      setIsInstalling(false);
    }
  };

  const showManualGuide =
    !isStandalone && !installSuccess && (manualGuideRequested || !canPrompt);
  const isDesktopFirefox =
    platform.browser === "firefox" && !platform.isMobile;
  const isDesktopSafari =
    platform.browser === "safari" && platform.isMac;

  const manualGuideTitle = platform.isIOS
    ? "How to install on iOS Safari"
    : isDesktopSafari
      ? "How to install on Safari"
      : isDesktopFirefox
        ? "Firefox desktop isn't supported"
        : "Manual browser installation";

  const manualGuideSubtitle = platform.isIOS
    ? "One-click install isn't supported on iOS Safari."
    : isDesktopSafari
      ? "One-click install isn't supported on Safari."
      : isDesktopFirefox
        ? "Firefox on desktop doesn't support installing standalone web apps."
        : "One-click install isn't available in this browser or environment right now.";

  const bulletDot = (
    <span
      className="mt-[0.45rem] h-1 w-1 rounded-full bg-[var(--accent)] shrink-0"
      aria-hidden="true"
    />
  );

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title={`Install ${APP_NAME} App`}
      icon={<Download className="w-4 h-4 text-[var(--accent)]" />}
      maxWidthClass="max-w-lg"
      containerHeightClass="h-auto max-h-[85vh]"
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-[0.6875rem] text-[var(--text-muted)]">
            Progressive Web App (PWA)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-xs font-medium text-[var(--text-main)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="p-5 pb-6 space-y-5 bg-[var(--bg-editor)] text-xs text-[var(--text-main)]">
        {/* Status / Action Bar */}
        {isStandalone || installSuccess ? (
          <div className="flex items-center gap-2 text-[var(--status-success-text)] font-medium text-xs pb-3 border-b border-[var(--border-subtle)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {APP_NAME} is already installed on this device (running in standalone mode).
            </span>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
            <div className="min-w-0">
              <div className="font-semibold text-sm text-[var(--text-highlight)]">
                Run {APP_NAME} as an App
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5">
                Dedicated window with offline support.
              </div>
            </div>

            {canPrompt ? (
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={isInstalling}
                className="px-4 py-2 rounded-sm font-semibold text-xs bg-[var(--accent)] hover:opacity-90 text-[var(--text-on-accent)] flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-opacity cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isInstalling ? "Installing..." : "Install Now"}</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 rounded-sm border border-[var(--border-color)] bg-[var(--bg-surface)] text-[0.6875rem] font-medium text-[var(--text-muted)] shrink-0 whitespace-nowrap select-none">
                {isDesktopFirefox ? "Not Available" : "Manual Install"}
              </span>
            )}
          </div>
        )}

        {/* Manual installation steps when native install prompt is unavailable */}
        {showManualGuide && (
          <div className="p-3.5 rounded-md bg-[var(--bg-app)] border border-[var(--border-subtle)] space-y-2">
            <div className="space-y-0.5">
              <div className="font-medium text-[var(--text-highlight)] text-[0.6875rem]">
                {manualGuideTitle}
              </div>
              <p className="text-[0.6875rem] text-[var(--text-muted)]">
                {manualGuideSubtitle}
              </p>
            </div>

            {platform.isIOS ? (
              <ol className="space-y-1.5 text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
                <li className="flex items-center gap-1.5 flex-wrap">
                  <span className="shrink-0">1. Tap the</span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] font-medium">
                    <Share className="w-3 h-3 text-[var(--accent)]" /> Share
                  </span>
                  <span>button in the Safari toolbar.</span>
                </li>
                <li className="flex items-center gap-1.5 flex-wrap">
                  <span className="shrink-0">2. Scroll down and tap</span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-[var(--text-main)] font-medium">
                    <PlusSquare className="w-3 h-3 text-[var(--accent)]" /> Add to Home Screen
                  </span>
                </li>
                <li>
                  3. Confirm by tapping <strong>Add</strong> in the top right.
                </li>
              </ol>
            ) : isDesktopSafari ? (
              <ul className="space-y-1.5 text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
                <li className="flex items-start gap-2">
                  {bulletDot}
                  <span>
                    Click <strong>Share</strong> in the toolbar, or open{" "}
                    <strong>File</strong> &rarr; <strong>Add to Dock...</strong>
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  {bulletDot}
                  <span>
                    Confirm to add <strong>{APP_NAME}</strong> to your Dock as a standalone window.
                  </span>
                </li>
              </ul>
            ) : isDesktopFirefox ? (
              <ul className="space-y-1.5 text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
                <li className="flex items-start gap-2">
                  {bulletDot}
                  <span>
                    Open <strong>{APP_NAME}</strong> in Chrome, Edge, or Safari to install it as a dedicated app window.
                  </span>
                </li>
              </ul>
            ) : (
              <ul className="space-y-1.5 text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
                <li className="flex items-start gap-2">
                  {bulletDot}
                  <span>
                    Look for the <strong>Install</strong> icon on the right side of the address bar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  {bulletDot}
                  <span>
                    Or open the browser menu &rarr;{" "}
                    <strong>Install {APP_NAME}...</strong> (or Save and share).
                  </span>
                </li>
              </ul>
            )}
          </div>
        )}

        {/* Benefits */}
        <div className="space-y-2.5">
          <div className="text-[0.6875rem] font-semibold text-[var(--text-subtle)] uppercase tracking-wider select-none">
            Why Install
          </div>

          <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
            <li className="flex items-start gap-2.5">
              <Monitor className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Distraction-Free Window:
                </strong>{" "}
                Runs in its own clean window without browser tabs, address bar, or extra toolbars.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 text-[var(--accent-blue)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Offline-Ready:
                </strong>{" "}
                Core editing, Markdown, and cached previews work without an internet connection.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Zap className="w-4 h-4 text-[var(--accent-yellow)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Fast Startup:
                </strong>{" "}
                Launches quickly from local cache with no server wait.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <LayoutGrid className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  App-Like Workflow:
                </strong>{" "}
                Pin to your taskbar or dock, switch windows easily, and open files directly where supported.
              </span>
            </li>
          </ul>
        </div>

        {!isStandalone && !installSuccess && (
          <p className="flex items-center gap-1.5 text-[0.6875rem] text-[var(--text-muted)]">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span>Your existing tabs and workspaces stay intact.</span>
          </p>
        )}
      </div>
    </ModalWrapper>
  );
};
