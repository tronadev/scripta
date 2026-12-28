import React, { useState } from "react";
import { KeyRound, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import type { WorkspaceSession } from "../../../core/types/workspace.types";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { useWorkspaceStore } from "../store/workspaceStore";
import { InlineBanner } from "../../../shared/components/InlineBanner";

interface LockedWorkspaceViewProps {
  workspace: WorkspaceSession;
}

export const LockedWorkspaceView: React.FC<LockedWorkspaceViewProps> = ({
  workspace,
}) => {
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const otherWorkspaces = workspaces.filter((w) => w.id !== workspace.id);

  const [mode, setMode] = useState<"password" | "recovery">("password");
  const [secret, setSecret] = useState("");
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasRecoveryKey = Boolean(workspace.vault?.recoveryWrappedDek);
  const tabCount = workspace.tabCount ?? workspace.tabs.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secret.trim()) {
      setErrorMsg(
        mode === "password"
          ? "Please enter your Master Password."
          : "Please enter your Recovery Key.",
      );
      return;
    }

    setIsUnlocking(true);
    setErrorMsg(null);
    try {
      await workspaceCoordinator.unlockWorkspace(
        workspace.id,
        secret.trim(),
        mode,
      );
      setSecret("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to unlock workspace.",
      );
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-[var(--bg-editor)]">
      <div className="w-full max-w-md rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-[var(--text-highlight)]">
            {workspace.name}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            This Encrypted Workspace is locked ({tabCount}{" "}
            {tabCount === 1 ? "tab" : "tabs"}). Enter your{" "}
            {mode === "password" ? "Master Password" : "Recovery Key"} to unlock
            for this session.
          </p>
        </div>

        {errorMsg && (
          <InlineBanner
            message={errorMsg}
            variant="error"
            compact
            onDismiss={() => setErrorMsg(null)}
          />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div>
            <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
              {mode === "password" ? "Master Password" : "Recovery Key"}
            </label>
            <input
              type={mode === "password" ? "password" : "text"}
              autoFocus
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder={
                mode === "password"
                  ? "Enter master password..."
                  : "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
              }
              className="w-full px-3 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={isUnlocking}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-[var(--accent)] hover:opacity-90 disabled:opacity-50 text-[var(--text-on-accent)] rounded-lg text-xs font-semibold transition-opacity cursor-pointer"
          >
            {isUnlocking ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : mode === "password" ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            <span>{isUnlocking ? "Unlocking..." : "Unlock Workspace"}</span>
          </button>
        </form>

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-[0.6875rem]">
          {hasRecoveryKey ? (
            <button
              type="button"
              onClick={() => {
                setMode((prev) =>
                  prev === "password" ? "recovery" : "password",
                );
                setSecret("");
                setErrorMsg(null);
              }}
              className="text-[var(--accent)] hover:underline cursor-pointer"
            >
              {mode === "password"
                ? "Use Recovery Key instead"
                : "Use Master Password instead"}
            </button>
          ) : (
            <span className="text-[var(--text-muted)]">Zero-Knowledge AES-256</span>
          )}

          {otherWorkspaces.length > 0 && (() => {
            const target = otherWorkspaces[0];
            const sameName = target.name === workspace.name;
            const targetTabs = target.vault
              ? (target.tabCount ?? target.tabs.length)
              : target.tabs.length;
            const label = sameName
              ? `Switch to ${target.name} (${targetTabs} ${targetTabs === 1 ? "tab" : "tabs"})`
              : `Switch to ${target.name}`;
            return (
              <button
                type="button"
                onClick={() =>
                  void workspaceCoordinator.switchWorkspace(target.id)
                }
                className="text-[var(--text-muted)] hover:text-[var(--text-main)] hover:underline cursor-pointer"
              >
                {label}
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
