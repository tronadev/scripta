import React, { useState } from "react";
import {
  ArrowLeftRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  Unlock,
} from "lucide-react";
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
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasRecoveryKey = Boolean(workspace.vault?.recoveryWrappedDek);
  const tabCount = workspace.tabCount ?? workspace.tabs.length;

  const updateCapsLock = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (mode === "password" && typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secret.trim()) {
      setErrorMsg(
        mode === "password"
          ? "Please enter your master password."
          : "Please enter your recovery key.",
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
      setShowPassword(false);
      setCapsLockOn(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to unlock workspace.",
      );
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <div
      className="h-full w-full flex items-center justify-center p-6 bg-[var(--bg-editor)] relative overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--accent) 7%, transparent) 0%, transparent 55%)",
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 shadow-xl space-y-5 relative">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[var(--bg-app)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-[var(--text-highlight)]">
            {workspace.name}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            This encrypted workspace is locked ({tabCount}{" "}
            {tabCount === 1 ? "tab" : "tabs"}). Enter your{" "}
            {mode === "password" ? "master password" : "recovery key"} to unlock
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
            <label
              htmlFor="vault-unlock-input"
              className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1"
            >
              {mode === "password" ? "Master Password" : "Recovery Key"}
            </label>
            <div className="relative">
              <input
                id="vault-unlock-input"
                type={mode === "password" && !showPassword ? "password" : "text"}
                autoFocus
                autoComplete={mode === "password" ? "current-password" : "off"}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                onKeyDown={updateCapsLock}
                onKeyUp={updateCapsLock}
                onBlur={() => setCapsLockOn(false)}
                placeholder={
                  mode === "password"
                    ? "Enter master password..."
                    : "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                }
                className={`w-full py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 transition-shadow ${
                  mode === "password" ? "pl-3 pr-9 font-sans" : "px-3 font-mono"
                }`}
              />
              {mode === "password" && (
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
            {mode === "password" && capsLockOn && (
              <p className="mt-1 text-[0.6875rem] text-[var(--status-warning-text)]">
                Caps Lock is on
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isUnlocking}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-[var(--accent)] hover:opacity-90 disabled:opacity-50 text-[var(--text-on-accent)] rounded-lg text-xs font-semibold transition-opacity cursor-pointer"
          >
            {isUnlocking ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : mode === "password" ? (
              <Unlock className="w-4 h-4" />
            ) : (
              <KeyRound className="w-4 h-4" />
            )}
            <span>{isUnlocking ? "Unlocking..." : "Unlock Workspace"}</span>
          </button>
        </form>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)] text-[0.6875rem]">
          {hasRecoveryKey ? (
            <button
              type="button"
              onClick={() => {
                setMode((prev) =>
                  prev === "password" ? "recovery" : "password",
                );
                setSecret("");
                setShowPassword(false);
                setCapsLockOn(false);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 py-1.5 px-2 -mx-2 rounded text-[var(--text-main)]/85 hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] transition-colors shrink-0 cursor-pointer"
            >
              {mode === "password" ? (
                <KeyRound className="w-3 h-3 shrink-0" />
              ) : (
                <Unlock className="w-3 h-3 shrink-0" />
              )}
              <span>
                {mode === "password"
                  ? "Use Recovery Key instead"
                  : "Use Master Password instead"}
              </span>
            </button>
          ) : (
            <span className="text-[var(--text-muted)] shrink-0">
              Zero-Knowledge AES-256
            </span>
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
                title={label}
                onClick={() =>
                  void workspaceCoordinator.switchWorkspace(target.id)
                }
                className="inline-flex items-center gap-1.5 py-1.5 px-2 -mx-2 rounded text-[var(--text-main)]/90 hover:text-[var(--text-highlight)] hover:bg-[var(--bg-tab-hover)] font-medium transition-colors min-w-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3 h-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default LockedWorkspaceView;
