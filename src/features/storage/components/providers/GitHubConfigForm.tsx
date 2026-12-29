import React, { useActionState, useState } from "react";
import { CheckCircle, ExternalLink, Eye, EyeOff, RefreshCw } from "lucide-react";
import { githubAdapter } from "../../adapters/githubAdapter";
import { GITHUB_ENDPOINTS } from "../../constants/storageEndpoints";
import type { GitHubAuthData } from "../../types/storage.types";

interface GitHubConfigFormProps {
  githubAuth: GitHubAuthData | null;
  isGitHubConnected: boolean;
  onConnected: () => Promise<void>;
  onError: (message: string) => void;
  onDisconnect: () => void;
}

export const GitHubConfigForm: React.FC<GitHubConfigFormProps> = ({
  githubAuth,
  isGitHubConnected,
  onConnected,
  onError,
  onDisconnect,
}) => {
  const [token, setToken] = useState(githubAuth?.personalAccessToken || "");
  const [owner, setOwner] = useState(githubAuth?.owner || "");
  const [repo, setRepo] = useState(githubAuth?.repo || "");
  const [showToken, setShowToken] = useState(false);

  const [, submitGitHubAction, isSavingGitHub] = useActionState(
    async (_prevState: unknown, formData: FormData) => {
      const nextToken = (formData.get("token") as string)?.trim();
      const nextOwner = (formData.get("owner") as string)?.trim();
      const nextRepo = (formData.get("repo") as string)?.trim();
      const branch = (formData.get("branch") as string)?.trim() || "main";

      if (!nextToken || !nextOwner || !nextRepo) {
        onError("Please fill in GitHub Token, Owner/Username, and Repo.");
        return null;
      }

      try {
        await githubAdapter.configure(nextToken, nextOwner, nextRepo, branch);
        await onConnected();
        return { success: true };
      } catch (err: unknown) {
        onError(
          err instanceof Error ? err.message : "GitHub configuration failed.",
        );
        return { error: true };
      }
    },
    null,
  );

  const canSubmit =
    token.trim().length > 0 &&
    owner.trim().length > 0 &&
    repo.trim().length > 0;

  return (
    <form action={submitGitHubAction} className="space-y-4">
      {/* Header & Overview */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider">
            GitHub Connection
          </h3>
          <a
            href={GITHUB_ENDPOINTS.DOCS_PAT}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[0.6875rem] text-[var(--accent)] hover:underline inline-flex items-center gap-1"
          >
            PAT Documentation
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Commit encrypted or unencrypted workspace backups directly to a GitHub
          repository (use a private repo for unencrypted backups). Access tokens
          remain in your browser
        </p>
      </div>

      {/* Permissions Guide & Quick Links */}
      <div className="p-2.5 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[0.6875rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            Required Token Permissions
          </span>
          <div className="flex items-center gap-2 text-[0.6875rem]">
            <span className="text-[var(--text-muted)]">Create token:</span>
            <a
              href={GITHUB_ENDPOINTS.CREATE_PAT_FINE_GRAINED}
              target="_blank"
              rel="noopener noreferrer"
              title="Fine-grained PAT: set Repository permissions → Contents to Read and write (Metadata is enabled automatically)"
              className="text-[var(--accent)] hover:underline font-medium inline-flex items-center gap-1"
            >
              Fine-grained
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
            <span className="text-[var(--text-muted)] text-[0.625rem]">|</span>
            <a
              href={GITHUB_ENDPOINTS.CREATE_PAT_CLASSIC}
              target="_blank"
              rel="noopener noreferrer"
              title="Classic PAT: select the 'repo' scope for private repositories (or 'public_repo' for public only)"
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] hover:underline inline-flex items-center gap-1"
            >
              Classic
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <div className="flex items-start gap-1.5 text-[0.6875rem] text-[var(--text-muted)]">
            <span
              title="Read, write & commit workspace files"
              style={{
                backgroundColor: "var(--status-success-bg)",
                borderColor: "var(--status-success-border)",
                color: "var(--status-success-text)",
              }}
              className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded border font-semibold shrink-0 cursor-help"
            >
              Contents: Read and write
            </span>
          </div>
          <div className="flex items-start gap-1.5 text-[0.6875rem] text-[var(--text-muted)]">
            <span
              title="Verify repository metadata & user access"
              style={{
                backgroundColor: "var(--status-info-bg)",
                borderColor: "var(--status-info-border)",
                color: "var(--status-info-text)",
              }}
              className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded border font-semibold shrink-0 cursor-help"
            >
              Metadata: Read-only
            </span>
          </div>
        </div>
      </div>

      {/* Form Fields */}
      <div className="space-y-3">
        <div>
          <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
            Personal Access Token (PAT)
          </label>
          <div className="relative">
            <input
              type={showToken ? "text" : "password"}
              name="token"
              placeholder="github_pat_... or ghp_..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-3 pr-9 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors font-mono"
              required
            />
            <button
              type="button"
              onClick={() => setShowToken((prev) => !prev)}
              title={showToken ? "Hide token" : "Show token"}
              aria-label={showToken ? "Hide token" : "Show token"}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
            >
              {showToken ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
              Owner / Organization
            </label>
            <input
              type="text"
              name="owner"
              placeholder="e.g. octocat"
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors"
              required
            />
          </div>
          <div>
            <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
              Repository Name
            </label>
            <input
              type="text"
              name="repo"
              placeholder="e.g. scripta-workspaces"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-[0.6875rem] font-medium text-[var(--text-muted)] mb-1">
            Branch
          </label>
          <input
            type="text"
            name="branch"
            placeholder="main"
            defaultValue={githubAuth?.branch || "main"}
            className="w-full px-3 py-2 text-xs bg-[var(--bg-app)] border border-[var(--border-color)] rounded-lg text-[var(--text-main)] focus:outline-hidden focus:border-[var(--accent)] transition-colors"
          />
        </div>

        {isGitHubConnected && githubAuth && (
          <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)]">
            <span
              className="text-xs font-medium flex items-center gap-1.5 min-w-0 truncate"
              style={{ color: "var(--status-success-text)" }}
            >
              <CheckCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                Connected to {githubAuth.owner}/{githubAuth.repo} (
                {githubAuth.branch || "main"})
              </span>
            </span>
            <button
              type="button"
              onClick={onDisconnect}
              style={{
                backgroundColor: "var(--status-danger-bg)",
                borderColor: "var(--status-danger-border)",
                color: "var(--status-danger-text)",
              }}
              className="px-3 py-1.5 hover:brightness-110 text-xs font-medium rounded border transition-all cursor-pointer shrink-0"
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSavingGitHub || !canSubmit}
          className="w-full py-2.5 bg-[var(--accent)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-[var(--text-on-accent)] rounded text-xs font-semibold transition-opacity flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSavingGitHub && (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          )}
          <span>
            {isSavingGitHub ? "Verifying & Connecting..." : "Verify & Connect"}
          </span>
        </button>
      </div>
    </form>
  );
};
