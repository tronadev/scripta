import React from "react";
import type {
  GitHubAuthData,
  ProviderConnectionSummary,
  StorageProviderId,
} from "../../types/storage.types";
import { DropboxConfigView } from "./DropboxConfigView";
import { GitHubConfigForm } from "./GitHubConfigForm";

interface ProviderConnectionViewProps {
  providerId: StorageProviderId;
  providerStatus?: ProviderConnectionSummary;
  isConnected: boolean;
  onStartOAuth: () => void;
  onConnected: (providerId: StorageProviderId, message: string) => Promise<void>;
  onError: (providerId: StorageProviderId, message: string) => void;
  onDisconnect: (providerId: StorageProviderId, providerName: string) => void;
}

export const ProviderConnectionView: React.FC<ProviderConnectionViewProps> = ({
  providerId,
  providerStatus,
  isConnected,
  onStartOAuth,
  onConnected,
  onError,
  onDisconnect,
}) => {
  if (providerId === "dropbox") {
    return (
      <DropboxConfigView
        isDropboxConnected={isConnected}
        onConnect={onStartOAuth}
        onDisconnect={() => onDisconnect("dropbox", "Dropbox")}
      />
    );
  }

  if (providerId === "github") {
    const githubAuth =
      (providerStatus?.authData as GitHubAuthData | null | undefined) ?? null;
    const formKey = githubAuth
      ? `${githubAuth.owner}/${githubAuth.repo}:${githubAuth.branch || "main"}:${githubAuth.personalAccessToken.slice(-4)}`
      : "disconnected";

    return (
      <GitHubConfigForm
        key={formKey}
        githubAuth={githubAuth}
        isGitHubConnected={isConnected}
        onConnected={() =>
          onConnected("github", "GitHub connected and verified successfully!")
        }
        onError={(msg) => onError("github", msg)}
        onDisconnect={() => onDisconnect("github", "GitHub")}
      />
    );
  }

  return null;
};
