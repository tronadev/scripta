import { dropboxAdapter } from "../adapters/dropboxAdapter";
import {
  githubAdapter,
  GITHUB_CONTENTS_MAX_BYTES,
} from "../adapters/githubAdapter";
import { cloudProviderRegistry } from "./cloudProviderRegistry";
import type { CloudProviderDescriptor } from "../types/storage.types";

export const dropboxProviderDescriptor: CloudProviderDescriptor = {
  id: "dropbox",
  name: "Dropbox",
  shortDescription: "OAuth 2.0 PKCE App Folder sync",
  aboutDetails:
    "Dropbox connects via OAuth 2.0 PKCE directly from your browser.\n\n• Dedicated Folder: Files are stored strictly inside your private App Folder at '/Apps/Scripta Text Editor/workspaces/'.\n• Privacy: Scripta cannot view, access, or modify any other files in your Dropbox.\n• Versioning: Fixed file paths enable native Dropbox Version History and conflict detection.",
  capabilities: {
    supportsOAuthCallback: true,
    supportsCasWrite: true,
    supportsVersionHistory: true,
  },
  adapter: dropboxAdapter,
  async getConnectionSummary() {
    const auth = await dropboxAdapter.getValidAuth();
    return {
      connected: auth !== null,
      label: auth ? "Dropbox App Folder" : undefined,
      authData: auth,
    };
  },
  startOAuthFlow() {
    return dropboxAdapter.startAuthFlow();
  },
  oauthCallbackParams: ["code", "state", "error", "error_description"],
  canHandleOAuthCallback(params) {
    return dropboxAdapter.canHandleOAuthCallback(params);
  },
  async handleOAuthCallback(params) {
    const code = params.get("code");
    if (!code) return false;
    return dropboxAdapter.handleAuthCallback(code, params.get("state"));
  },
};

export const githubProviderDescriptor: CloudProviderDescriptor = {
  id: "github",
  name: "GitHub",
  shortDescription: "Personal Access Token repository sync",
  aboutDetails:
    "GitHub connects using your Personal Access Token (PAT) directly from the client.\n\n• Target Repository: Workspaces are committed to the repository and branch of your choice (e.g. 'owner/repo').\n• Security: Your token is encrypted with a device-bound key in IndexedDB and never sent to any intermediary server.\n• Versioning: Fixed file paths enable native Git commit history and SHA-based conflict detection (1 MB per file limit).",
  capabilities: {
    supportsOAuthCallback: false,
    supportsCasWrite: true,
    supportsVersionHistory: true,
    maxFileSizeBytes: GITHUB_CONTENTS_MAX_BYTES,
  },
  adapter: githubAdapter,
  async getConnectionSummary() {
    const auth = await githubAdapter.getValidAuth();
    return {
      connected: auth !== null,
      label: auth ? `${auth.owner}/${auth.repo}` : undefined,
      authData: auth,
    };
  },
};

let initialized = false;

export function registerBuiltinCloudProviders(): void {
  if (initialized) return;
  initialized = true;
  cloudProviderRegistry.register(dropboxProviderDescriptor);
  cloudProviderRegistry.register(githubProviderDescriptor);
}

registerBuiltinCloudProviders();
