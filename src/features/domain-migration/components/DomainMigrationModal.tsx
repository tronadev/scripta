import React, { useState, useCallback } from "react";
import {
  ArrowRightLeft,
  Clock,
  Cloud,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Smartphone,
} from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { APP_NAME, DOMAIN_MIGRATION } from "../../../core/constants/app";
import { useWorkspaceStore } from "../../workspace/store/workspaceStore";
import { useIsWorkspaceLocked } from "../../workspace/hooks/useWorkspaceVault";
import { loadWorkspaceFolderService } from "../../workspace/utils/folderSyncSupport";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { isRunningStandalone } from "../../settings/services/pwaInstallService";
import {
  dismissDomainMigration,
  isDomainMigrationTargetConfigured,
} from "../domainMigrationService";

export interface DomainMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCloudSync: () => void;
}

export const DomainMigrationModal: React.FC<DomainMigrationModalProps> = ({
  isOpen,
  onClose,
  onOpenCloudSync,
}) => {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);
  const isActiveLocked = useIsWorkspaceLocked(activeWorkspaceId);

  const [isExportingZip, setIsExportingZip] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{
    message: string;
    variant: "success" | "error";
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isStandalone = isRunningStandalone();
  const isTargetConfigured = isDomainMigrationTargetConfigured();
  const hasMultipleWorkspaces = workspaces.length > 1;
  const legacyHost =
    typeof window !== "undefined" && window.location.hostname
      ? window.location.hostname
      : DOMAIN_MIGRATION.LEGACY_HOSTS[0];

  const handleRemindLater = useCallback(() => {
    dismissDomainMigration();
    onClose();
  }, [onClose]);

  const handleCloseOnly = useCallback(() => {
    // Closing via X/Esc/backdrop only hides for this visit without starting the 3-day cooldown
    onClose();
  }, [onClose]);

  const handleOpenCloudSync = useCallback(() => {
    // Do not set the 3-day dismissal so the user can return cleanly after syncing
    onClose();
    onOpenCloudSync();
  }, [onClose, onOpenCloudSync]);

  const handleDownloadZip = useCallback(async () => {
    if (!activeWorkspace || isActiveLocked || isExportingZip) return;

    setIsExportingZip(true);
    setBackupFeedback(null);
    try {
      await workspaceCoordinator.saveCurrentWorkspaceState();
      const freshWorkspace =
        useWorkspaceStore
          .getState()
          .workspaces.find((w) => w.id === activeWorkspace.id) ??
        activeWorkspace;
      const { workspaceFolderService } = await loadWorkspaceFolderService();
      const result =
        await workspaceFolderService.downloadWorkspaceAsZip(freshWorkspace);
      const skipped = result?.skippedImageCount ?? 0;
      const skippedNote =
        skipped > 0
          ? ` (${skipped} image tab${skipped > 1 ? "s" : ""} skipped)`
          : "";
      setBackupFeedback({
        message: `Exported "${freshWorkspace.name}" as a ZIP backup${skippedNote}. You can import it on the new domain.`,
        variant: "success",
      });
    } catch (err) {
      console.error("[DomainMigrationModal] ZIP export failed:", err);
      setBackupFeedback({
        message:
          "Failed to export workspace ZIP. Please try again or use Cloud Sync.",
        variant: "error",
      });
    } finally {
      setIsExportingZip(false);
    }
  }, [activeWorkspace, isActiveLocked, isExportingZip]);

  const handleCopyUrl = useCallback(async () => {
    if (!isTargetConfigured) return;
    try {
      await navigator.clipboard.writeText(DOMAIN_MIGRATION.TARGET_URL);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard permission failures
    }
  }, [isTargetConfigured]);

  const handleOpenNewDomain = useCallback(() => {
    if (!isTargetConfigured) return;
    window.open(
      DOMAIN_MIGRATION.TARGET_URL,
      "_blank",
      "noopener,noreferrer",
    );
  }, [isTargetConfigured]);

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={handleCloseOnly}
      title={`${APP_NAME} Has Moved`}
      icon={<ArrowRightLeft className="w-4 h-4 text-[var(--accent)]" />}
      maxWidthClass="max-w-lg"
      containerHeightClass="h-auto max-h-[85vh]"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            onClick={handleRemindLater}
            className="px-3.5 py-1.5 rounded-sm border border-[var(--status-info-border)] bg-[var(--status-info-bg)] hover:opacity-90 text-xs font-medium text-[var(--status-info-text)] flex items-center gap-1.5 transition-opacity cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Remind Me in {DOMAIN_MIGRATION.REMIND_AFTER_DAYS} Days</span>
          </button>
          <button
            type="button"
            onClick={handleOpenNewDomain}
            disabled={!isTargetConfigured}
            className="px-3.5 py-1.5 rounded-sm font-semibold text-xs bg-[var(--accent)] hover:opacity-90 text-[var(--text-on-accent)] flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Open New Domain</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      }
    >
      <div className="p-5 space-y-4 bg-[var(--bg-editor)] text-xs text-[var(--text-main)]">
        {/* Core migration explanation & warning */}
        <div className="space-y-2.5">
          <p className="text-xs text-[var(--text-main)] leading-relaxed">
            {APP_NAME} has moved from{" "}
            <span className="font-mono text-[var(--text-highlight)]">
              {legacyHost}
            </span>{" "}
            to{" "}
            <span className="font-mono text-[var(--text-highlight)]">
              {DOMAIN_MIGRATION.TARGET_DISPLAY_HOST}
            </span>
            . Please switch before{" "}
            <strong className="font-semibold text-[var(--text-highlight)]">
              {DOMAIN_MIGRATION.REDIRECT_DATE}
            </strong>
            , before the old domain automatically redirects you to the new
            domain.
          </p>
          <InlineBanner
            variant="warning"
            dismissible={false}
            message="Because each domain has its own browser storage, your tabs, workspaces, and scripts will not transfer automatically. Back them up before switching."
          />
        </div>

        {/* Step 1: Back up */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              1. Back Up Before Moving
            </h3>
            {hasMultipleWorkspaces && (
              <span className="text-[0.6875rem] text-[var(--text-muted)]">
                {workspaces.length} workspaces locally
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={!activeWorkspace || isActiveLocked || isExportingZip}
              className="w-full p-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-left transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-3"
            >
              {isExportingZip ? (
                <Loader2 className="w-4 h-4 text-[var(--accent-purple)] shrink-0 animate-spin" />
              ) : isActiveLocked ? (
                <Lock className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              ) : (
                <Download className="w-4 h-4 text-[var(--accent-purple)] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-highlight)]">
                  Download as ZIP
                </div>
                <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5 leading-snug">
                  {isActiveLocked
                    ? "Unlock active workspace to export."
                    : activeWorkspace
                      ? `Save "${activeWorkspace.name}" to import later.`
                      : "No active workspace to export."}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={handleOpenCloudSync}
              className="w-full p-3 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] text-left transition-colors cursor-pointer flex items-center gap-3"
            >
              <Cloud className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-[var(--text-highlight)]">
                  Cloud Sync
                </div>
                <p className="text-[0.6875rem] text-[var(--text-muted)] mt-0.5 leading-snug">
                  Sync the active workspace via cloud storage.
                </p>
              </div>
            </button>
          </div>

          {hasMultipleWorkspaces && (
            <p className="text-[0.6875rem] text-[var(--text-muted)] leading-snug">
              Note: Both backup options apply to the active workspace only.
              Switch workspaces to back up each one.
            </p>
          )}

          {backupFeedback && (
            <InlineBanner
              variant={backupFeedback.variant}
              message={backupFeedback.message}
              compact
              onDismiss={() => setBackupFeedback(null)}
            />
          )}
        </section>

        {/* Step 2: New domain */}
        <section className="space-y-2">
          <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
            2. Switch to the New Domain
          </h3>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-app)]">
            <div className="font-mono text-xs text-[var(--text-highlight)] truncate min-w-0">
              {DOMAIN_MIGRATION.TARGET_DISPLAY_HOST}
            </div>
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              disabled={!isTargetConfigured}
              className="px-2.5 py-1 rounded-sm border border-[var(--border-color)] bg-[var(--bg-control)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] font-medium text-[var(--text-main)] flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Copy new URL"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3 h-3 text-[var(--status-success-text)]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy URL</span>
                </>
              )}
            </button>
          </div>

          {!isTargetConfigured && (
            <p className="text-[0.6875rem] text-[var(--status-warning-text)] leading-snug">
              Placeholder config detected: update{" "}
              <code className="font-mono">DOMAIN_MIGRATION</code> in{" "}
              <code className="font-mono">src/core/constants/app.ts</code>{" "}
              before deploying.
            </p>
          )}
        </section>

        {/* PWA Standalone note */}
        {isStandalone && (
          <div className="p-3 rounded-md bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <p className="text-[0.6875rem] text-[var(--text-muted)] leading-relaxed">
              You are running the installed app from the old domain. After
              backing up your data, reinstall {APP_NAME} from{" "}
              <strong className="text-[var(--text-main)]">
                {DOMAIN_MIGRATION.TARGET_DISPLAY_HOST}
              </strong>{" "}
              and remove this old app shortcut.
            </p>
          </div>
        )}
      </div>
    </ModalWrapper>
  );
};
