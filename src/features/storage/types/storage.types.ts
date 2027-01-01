/**
 * Types, typed errors, and plugin contracts for Cloud Storage Providers & Sync.
 */

export type StorageProviderId = string;

export type CloudStorageErrorCode =
  | "AUTH_EXPIRED"
  | "CONFLICT"
  | "NOT_FOUND"
  | "RATE_LIMIT"
  | "NETWORK"
  | "PAYLOAD_TOO_LARGE"
  | "VAULT_LOCKED"
  | "UNKNOWN";

export class CloudStorageError extends Error {
  readonly code: CloudStorageErrorCode;
  readonly status?: number;
  readonly retryAfterSec?: number;

  constructor(
    code: CloudStorageErrorCode,
    message: string,
    options?: { status?: number; retryAfterSec?: number; cause?: unknown },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "CloudStorageError";
    this.code = code;
    this.status = options?.status;
    this.retryAfterSec = options?.retryAfterSec;
  }
}

export function isCloudStorageError(err: unknown): err is CloudStorageError {
  return err instanceof CloudStorageError;
}

export interface StorageItem {
  id: string;
  name: string;
  path: string;
  type: "file" | "folder";
  /** Provider revision token (Dropbox `rev` or GitHub blob `sha`) */
  rev?: string;
  size?: number;
  updatedAt?: number;
}

export interface ReadFileResult {
  content: string;
  rev?: string;
  updatedAt?: number;
}

export interface WriteFileOptions {
  /** Compare-And-Swap revision token. Throws CloudStorageError("CONFLICT") on mismatch. */
  expectedRev?: string;
  signal?: AbortSignal;
}

export interface WriteFileResult {
  rev: string;
  updatedAt: number;
  size?: number;
}

export interface DeleteFileOptions {
  expectedRev?: string;
  signal?: AbortSignal;
}

export interface CloudStorageAdapter {
  readonly providerId: StorageProviderId;
  readonly name: string;

  isAuthenticated(): Promise<boolean>;
  disconnect(): Promise<void>;

  readFile(path: string, signal?: AbortSignal): Promise<string>;
  readFileWithMeta(path: string, signal?: AbortSignal): Promise<ReadFileResult>;
  writeFile(
    path: string,
    content: string,
    options?: WriteFileOptions,
  ): Promise<WriteFileResult>;
  deleteFile(path: string, options?: DeleteFileOptions): Promise<void>;
  listFiles(folderPath?: string, signal?: AbortSignal): Promise<StorageItem[]>;
}

export interface CloudProviderCapabilities {
  supportsOAuthCallback: boolean;
  supportsCasWrite: boolean;
  supportsVersionHistory: boolean;
  maxFileSizeBytes?: number;
}

export interface ProviderConnectionSummary {
  connected: boolean;
  label?: string;
  authData?: unknown;
}

export interface CloudProviderDescriptor {
  readonly id: StorageProviderId;
  readonly name: string;
  readonly shortDescription: string;
  readonly aboutDetails: string;
  readonly capabilities: CloudProviderCapabilities;
  readonly adapter: CloudStorageAdapter;
  getConnectionSummary(): Promise<ProviderConnectionSummary>;
  startOAuthFlow?(): Promise<void>;
  /** Query parameter names consumed by this provider's OAuth callback (stripped after handling). */
  readonly oauthCallbackParams?: readonly string[];
  canHandleOAuthCallback?(params: URLSearchParams): boolean;
  handleOAuthCallback?(params: URLSearchParams): Promise<boolean>;
}

export const CLOUD_PROVIDER_NAMES: Record<string, string> = {
  dropbox: "Dropbox",
  github: "GitHub",
};

export interface DropboxAuthData {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // Unix timestamp in ms
  accountId?: string;
}

export interface GitHubAuthData {
  personalAccessToken: string;
  owner: string;
  repo: string;
  branch?: string;
  userLogin?: string;
}
