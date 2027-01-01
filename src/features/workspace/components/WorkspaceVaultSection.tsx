import React, { useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import type { WorkspaceSession } from "../../../core/types/workspace.types";
import { MIN_VAULT_PASSWORD_LENGTH } from "../../../core/utils/cryptoUtils";
import { workspaceCoordinator } from "../../../app/coordinators/workspaceCoordinator";
import { useIsWorkspaceLocked } from "../hooks/useWorkspaceVault";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import { SettingSelect } from "../../../shared/components/SettingSelect";

interface WorkspaceVaultSectionProps {
  workspace: WorkspaceSession;
}

const AUTO_LOCK_OPTIONS = [
  { value: 0, label: "Never (tab close)" },
  { value: 5, label: "5 minutes" },
  { value: 15, label: "15 minutes" },
  { value: 30, label: "30 minutes" },
  { value: 60, label: "60 minutes" },
];

type VaultActionMode = "idle" | "enable" | "change" | "disable";

interface PasswordInputProps {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

const PasswordInput: React.FC<PasswordInputProps> = ({
  placeholder,
  value,
  onChange,
  required,
}) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-1.5 pr-8 text-xs bg-[var(--bg-surface)] border border-[var(--border-color)] rounded text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)]"
        required={required}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] transition-colors cursor-pointer"
        aria-label={visible ? "Hide password" : "Show password"}
        title={visible ? "Hide password" : "Show password"}
      >
        {visible ? (
          <EyeOff className="w-3.5 h-3.5" />
        ) : (
          <Eye className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
};

export const WorkspaceVaultSection: React.FC<WorkspaceVaultSectionProps> = ({
  workspace,
}) => {
  const isEncrypted = Boolean(workspace.vault);
  const isLocked = useIsWorkspaceLocked(workspace.id);
  const defaultAutoLock = useSettingsStore(
    (s) => s.settings.vaultAutoLockMinutes ?? 15,
  );
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  const [mode, setMode] = useState<VaultActionMode>("idle");
  const [verifyMode, setVerifyMode] = useState<"password" | "recovery">(
    "password",
  );
  const [currentSecret, setCurrentSecret] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(
    workspace.vault?.autoLockMinutes ?? defaultAutoLock,
  );
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hasRecoveryKey = Boolean(workspace.vault?.recoveryWrappedDek);

  const resetForm = () => {
    setMode("idle");
    setVerifyMode("password");
    setCurrentSecret("");
    setNewPassword("");
    setConfirmPassword("");
    setErrorMsg(null);
  };

  const handleEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.length < MIN_VAULT_PASSWORD_LENGTH) {
      setErrorMsg(
        `Master Password must be at least ${MIN_VAULT_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setIsBusy(true);
    try {
      const result = await workspaceCoordinator.enableWorkspaceEncryption(
        workspace.id,
        newPassword,
        { autoLockMinutes },
      );
      setRecoveryKey(result.recoveryKey);
      resetForm();
      setSuccessMsg(
        "Workspace encrypted. Save your Recovery Key below before closing!",
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to enable encryption.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!currentSecret.trim()) {
      setErrorMsg(
        verifyMode === "recovery"
          ? "Enter your Recovery Key."
          : "Enter your current Master Password.",
      );
      return;
    }
    if (newPassword.length < MIN_VAULT_PASSWORD_LENGTH) {
      setErrorMsg(
        `New Master Password must be at least ${MIN_VAULT_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("New passwords do not match.");
      return;
    }

    setIsBusy(true);
    try {
      await workspaceCoordinator.changeWorkspacePassword(
        workspace.id,
        currentSecret.trim(),
        newPassword,
        verifyMode,
      );
      resetForm();
      setSuccessMsg("Master Password updated successfully.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to change password.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!currentSecret.trim()) {
      setErrorMsg(
        verifyMode === "recovery"
          ? "Enter your Recovery Key to confirm."
          : "Enter your Master Password to confirm.",
      );
      return;
    }

    setIsBusy(true);
    try {
      await workspaceCoordinator.disableWorkspaceEncryption(
        workspace.id,
        currentSecret.trim(),
        verifyMode,
      );
      resetForm();
      setRecoveryKey(null);
      setSuccessMsg("Workspace encryption disabled.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to disable encryption.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!recoveryKey) return;
    await navigator.clipboard.writeText(recoveryKey);
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 2000);
  };

  return (
    <div className="space-y-2.5">
      <label className="text-[0.625rem] uppercase tracking-wider font-semibold text-[var(--text-muted)] flex items-center gap-1">
        <Lock className="w-3 h-3" />
        Encryption (Vault)
      </label>

      {successMsg && (
        <InlineBanner
          message={successMsg}
          variant="success"
          compact
          onDismiss={() => setSuccessMsg(null)}
        />
      )}
      {errorMsg && (
        <InlineBanner
          message={errorMsg}
          variant="error"
          compact
          onDismiss={() => setErrorMsg(null)}
        />
      )}

      {recoveryKey && (
        <div
          style={{
            backgroundColor: "var(--status-warning-bg)",
            borderColor: "var(--status-warning-border)",
          }}
          className="p-3 rounded-lg border space-y-2"
        >
          <div
            style={{ color: "var(--status-warning-text)" }}
            className="text-xs font-semibold flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            Save Your One-Time Recovery Key
          </div>
          <p className="text-[0.6875rem] text-[var(--text-main)] leading-relaxed">
            This key is shown only once. If you forget your Master Password,
            this is the only way to unlock your Encrypted Workspace.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-2.5 py-1.5 rounded bg-[var(--bg-app)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-highlight)] select-all break-all">
              {recoveryKey}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyRecovery()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] cursor-pointer shrink-0"
            >
              {copiedRecovery ? (
                <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedRecovery ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
      )}

      <div className="p-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {isEncrypted ? (
              <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
            ) : (
              <ShieldOff className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text-main)]">
                {isEncrypted
                  ? isLocked
                    ? "Encrypted (Locked)"
                    : "Encrypted (Unlocked)"
                  : "Standard Workspace (Unencrypted)"}
              </div>
              <div className="text-[0.625rem] text-[var(--text-muted)]">
                {isEncrypted
                  ? "Protected at rest in IndexedDB & Cloud with AES-256-GCM"
                  : "Enable Zero-Knowledge Vault encryption for local & cloud data"}
              </div>
            </div>
          </div>

          {!isEncrypted && mode === "idle" && (
            <button
              type="button"
              onClick={() => {
                setMode("enable");
                setSuccessMsg(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] text-[0.6875rem] font-semibold hover:opacity-90 cursor-pointer shrink-0"
            >
              Enable
            </button>
          )}

          {isEncrypted && mode === "idle" && (
            <div className="flex items-center gap-1.5 shrink-0">
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => void workspaceCoordinator.lockWorkspace(workspace.id)}
                  className="flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  Lock
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode("change");
                  setSuccessMsg(null);
                }}
                className="px-2 py-1 rounded border border-[var(--border-color)] hover:bg-[var(--bg-tab-hover)] text-[0.6875rem] text-[var(--text-main)] cursor-pointer"
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("disable");
                  setSuccessMsg(null);
                }}
                style={{ color: "var(--status-danger-text)" }}
                className="px-2 py-1 rounded hover:bg-[var(--status-danger-bg)] text-[0.6875rem] cursor-pointer"
              >
                Disable
              </button>
            </div>
          )}
        </div>

        {isEncrypted && mode === "idle" && (
          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <SettingSelect<number>
              label="Idle Auto-Lock"
              value={defaultAutoLock}
              options={AUTO_LOCK_OPTIONS}
              onChange={(val) => {
                setAutoLockMinutes(val);
                updateSettings({ vaultAutoLockMinutes: val });
              }}
            />
          </div>
        )}

        {mode === "enable" && (
          <form onSubmit={(e) => void handleEnable(e)} className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <PasswordInput
                placeholder={`Master Password (min ${MIN_VAULT_PASSWORD_LENGTH} chars)`}
                value={newPassword}
                onChange={setNewPassword}
                required
              />
              <PasswordInput
                placeholder="Confirm Master Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                required
              />
            </div>
            <SettingSelect<number>
              label="Idle Auto-Lock"
              value={autoLockMinutes}
              options={AUTO_LOCK_OPTIONS}
              onChange={setAutoLockMinutes}
            />
            <p className="text-[0.625rem] text-[var(--text-muted)] leading-relaxed">
              Save the one-time Recovery Key shown after enabling — lost
              passwords cannot be recovered without it.
            </p>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={resetForm}
                className="px-2.5 py-1 text-xs rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="flex items-center gap-1 px-3 py-1 text-xs rounded bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {isBusy && <RefreshCw className="w-3 h-3 animate-spin" />}
                Encrypt Workspace
              </button>
            </div>
          </form>
        )}

        {mode === "change" && (
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
            {verifyMode === "recovery" ? (
              <input
                type="text"
                placeholder="Recovery Key (XXXX-XXXX-XXXX-XXXX-XXXX-XXXX)"
                value={currentSecret}
                onChange={(e) => setCurrentSecret(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-surface)] border border-[var(--border-color)] rounded text-[var(--text-main)] font-mono focus:outline-hidden focus:border-[var(--accent)]"
                required
              />
            ) : (
              <PasswordInput
                placeholder="Current Master Password"
                value={currentSecret}
                onChange={setCurrentSecret}
                required
              />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <PasswordInput
                placeholder={`New Master Password (min ${MIN_VAULT_PASSWORD_LENGTH} chars)`}
                value={newPassword}
                onChange={setNewPassword}
                required
              />
              <PasswordInput
                placeholder="Confirm New Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                required
              />
            </div>
            <div className="flex items-center justify-between gap-1.5">
              {hasRecoveryKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setVerifyMode((prev) =>
                      prev === "password" ? "recovery" : "password",
                    );
                    setCurrentSecret("");
                    setErrorMsg(null);
                  }}
                  className="text-[0.6875rem] text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {verifyMode === "password"
                    ? "Use Recovery Key instead"
                    : "Use Master Password instead"}
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-2.5 py-1 text-xs rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  className="flex items-center gap-1 px-3 py-1 text-xs rounded bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {isBusy && <RefreshCw className="w-3 h-3 animate-spin" />}
                  Update Password
                </button>
              </div>
            </div>
          </form>
        )}

        {mode === "disable" && (
          <form onSubmit={(e) => void handleDisable(e)} className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
            {verifyMode === "recovery" ? (
              <input
                type="text"
                placeholder="Enter Recovery Key to disable encryption"
                value={currentSecret}
                onChange={(e) => setCurrentSecret(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-surface)] border border-[var(--border-color)] rounded text-[var(--text-main)] font-mono focus:outline-hidden focus:border-[var(--accent)]"
                required
              />
            ) : (
              <PasswordInput
                placeholder="Enter Master Password to disable encryption"
                value={currentSecret}
                onChange={setCurrentSecret}
                required
              />
            )}
            <div className="flex items-center justify-between gap-1.5">
              {hasRecoveryKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setVerifyMode((prev) =>
                      prev === "password" ? "recovery" : "password",
                    );
                    setCurrentSecret("");
                    setErrorMsg(null);
                  }}
                  className="text-[0.6875rem] text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {verifyMode === "password"
                    ? "Use Recovery Key instead"
                    : "Use Master Password instead"}
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-2.5 py-1 text-xs rounded hover:bg-[var(--bg-tab-hover)] text-[var(--text-muted)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBusy}
                  style={{
                    backgroundColor: "var(--status-danger-bg)",
                    borderColor: "var(--status-danger-border)",
                    color: "var(--status-danger-text)",
                  }}
                  className="flex items-center gap-1 px-3 py-1 text-xs rounded border font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {isBusy && <RefreshCw className="w-3 h-3 animate-spin" />}
                  Disable Encryption
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
