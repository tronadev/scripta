import { DROPBOX_ENDPOINTS } from "../constants/storageEndpoints";
import { cloudAuthRepository } from "../../../core/persistence";
import type { ICloudAuthRepository } from "../../../core/persistence/types";
import {
  CloudStorageError,
  type CloudStorageAdapter,
  type DeleteFileOptions,
  type DropboxAuthData,
  type ReadFileResult,
  type StorageItem,
  type WriteFileOptions,
  type WriteFileResult,
} from "../types/storage.types";

const DROPBOX_AUTH_KEY = "dropbox_auth";
const PKCE_VERIFIER_SESSION_KEY = "dropbox_pkce_verifier";
const OAUTH_STATE_SESSION_KEY = "dropbox_oauth_state";
const OAUTH_STATE_PREFIX = "dropbox:";

function randomHex(byteLength: number): string {
  const array = new Uint8Array(byteLength);
  window.crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateCodeVerifier(): string {
  return randomHex(32);
}

function generateOAuthState(): string {
  return `${OAUTH_STATE_PREFIX}${randomHex(16)}`;
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoder = new TextEncoder();
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    encoder.encode(verifier),
  );
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function parseRetryAfter(res: Response): number | undefined {
  const header = res.headers.get("Retry-After");
  if (!header) return undefined;
  const parsed = Number(header);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function isDropboxPathNotFound(errText: string): boolean {
  return errText.includes("not_found");
}

function isDropboxConflict(errText: string): boolean {
  return errText.includes("conflict") || errText.includes("incorrect_offset");
}

interface DropboxListEntry {
  ".tag": "file" | "folder";
  name: string;
  path_display: string;
  rev?: string;
  size?: number;
  server_modified?: string;
}

interface DropboxListResponse {
  entries?: DropboxListEntry[];
  has_more?: boolean;
  cursor?: string;
}

export class DropboxAdapter implements CloudStorageAdapter {
  readonly providerId = "dropbox";
  readonly name = "Dropbox";

  private cachedAuth: DropboxAuthData | null = null;
  private readonly authRepo: ICloudAuthRepository;

  constructor(authRepo: ICloudAuthRepository = cloudAuthRepository) {
    this.authRepo = authRepo;
  }

  async isAuthenticated(): Promise<boolean> {
    const auth = await this.getValidAuth();
    return auth !== null;
  }

  async getValidAuth(): Promise<DropboxAuthData | null> {
    if (!this.cachedAuth) {
      this.cachedAuth =
        await this.authRepo.load<DropboxAuthData>(DROPBOX_AUTH_KEY);
    }
    if (!this.cachedAuth) return null;

    const now = Date.now();
    if (
      this.cachedAuth.expiresAt - now < 5 * 60 * 1000 &&
      this.cachedAuth.refreshToken
    ) {
      await this.refreshAccessToken(this.cachedAuth.refreshToken);
    }

    return this.cachedAuth;
  }

  async startAuthFlow(): Promise<void> {
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await generateCodeChallenge(codeVerifier);
    const state = generateOAuthState();

    sessionStorage.setItem(PKCE_VERIFIER_SESSION_KEY, codeVerifier);
    sessionStorage.setItem(OAUTH_STATE_SESSION_KEY, state);

    const redirectUri = encodeURIComponent(
      DROPBOX_ENDPOINTS.DROPBOX_REDIRECT_URI,
    );
    const clientId = encodeURIComponent(DROPBOX_ENDPOINTS.DROPBOX_APP_KEY);
    const challenge = encodeURIComponent(codeChallenge);
    const encodedState = encodeURIComponent(state);

    const authUrl =
      `${DROPBOX_ENDPOINTS.OAUTH_AUTHORIZE}?` +
      `client_id=${clientId}` +
      `&response_type=code` +
      `&state=${encodedState}` +
      `&code_challenge=${challenge}` +
      `&code_challenge_method=S256` +
      `&token_access_type=offline` +
      `&redirect_uri=${redirectUri}`;

    window.location.href = authUrl;
  }

  canHandleOAuthCallback(params: URLSearchParams): boolean {
    const code = params.get("code");
    if (!code) return false;
    const state = params.get("state");
    if (state) {
      return state.startsWith(OAUTH_STATE_PREFIX);
    }
    // Fallback compatibility when a redirect came back without state while verifier exists
    return Boolean(sessionStorage.getItem(PKCE_VERIFIER_SESSION_KEY));
  }

  async handleAuthCallback(code: string, state?: string | null): Promise<boolean> {
    const codeVerifier = sessionStorage.getItem(PKCE_VERIFIER_SESSION_KEY);
    if (!codeVerifier) {
      throw new Error("Missing PKCE code verifier in session storage.");
    }

    const expectedState = sessionStorage.getItem(OAUTH_STATE_SESSION_KEY);
    if (expectedState && state !== expectedState) {
      sessionStorage.removeItem(PKCE_VERIFIER_SESSION_KEY);
      sessionStorage.removeItem(OAUTH_STATE_SESSION_KEY);
      throw new Error(
        "OAuth state mismatch detected. Please try connecting to Dropbox again.",
      );
    }

    const params = new URLSearchParams();
    params.append("code", code);
    params.append("grant_type", "authorization_code");
    params.append("client_id", DROPBOX_ENDPOINTS.DROPBOX_APP_KEY);
    params.append("redirect_uri", DROPBOX_ENDPOINTS.DROPBOX_REDIRECT_URI);
    params.append("code_verifier", codeVerifier);

    const res = await fetch(DROPBOX_ENDPOINTS.OAUTH_TOKEN, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new CloudStorageError(
        "AUTH_EXPIRED",
        `Dropbox token exchange failed: ${errText}`,
        { status: res.status },
      );
    }

    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      account_id?: string;
    };
    const authData: DropboxAuthData = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + (data.expires_in || 14400) * 1000,
      accountId: data.account_id,
    };

    sessionStorage.removeItem(PKCE_VERIFIER_SESSION_KEY);
    sessionStorage.removeItem(OAUTH_STATE_SESSION_KEY);
    this.cachedAuth = authData;
    await this.authRepo.save(DROPBOX_AUTH_KEY, authData);
    return true;
  }

  private async refreshAccessToken(refreshToken: string): Promise<void> {
    const params = new URLSearchParams();
    params.append("grant_type", "refresh_token");
    params.append("refresh_token", refreshToken);
    params.append("client_id", DROPBOX_ENDPOINTS.DROPBOX_APP_KEY);

    let res: Response;
    try {
      res = await fetch(DROPBOX_ENDPOINTS.OAUTH_TOKEN, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });
    } catch (cause) {
      throw new CloudStorageError(
        "NETWORK",
        "Network error while refreshing Dropbox token.",
        { cause },
      );
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      if (res.status === 400 || res.status === 401) {
        throw new CloudStorageError(
          "AUTH_EXPIRED",
          `Dropbox session expired. Please reconnect your account. ${errText}`.trim(),
          { status: res.status },
        );
      }
      if (res.status === 429) {
        throw new CloudStorageError(
          "RATE_LIMIT",
          "Dropbox rate limit reached while refreshing token.",
          { status: res.status, retryAfterSec: parseRetryAfter(res) },
        );
      }
      throw new CloudStorageError(
        "UNKNOWN",
        `Failed to refresh Dropbox token (${res.status}).`,
        { status: res.status },
      );
    }

    const data = (await res.json()) as {
      access_token: string;
      expires_in?: number;
    };
    if (this.cachedAuth) {
      this.cachedAuth = {
        ...this.cachedAuth,
        accessToken: data.access_token,
        expiresAt: Date.now() + (data.expires_in || 14400) * 1000,
      };
      await this.authRepo.save(DROPBOX_AUTH_KEY, this.cachedAuth);
    }
  }

  async disconnect(): Promise<void> {
    this.cachedAuth = null;
    sessionStorage.removeItem(PKCE_VERIFIER_SESSION_KEY);
    sessionStorage.removeItem(OAUTH_STATE_SESSION_KEY);
    await this.authRepo.delete(DROPBOX_AUTH_KEY);
  }

  private normalizePath(path: string): string {
    const clean = path.trim().replace(/^\/+/, "");
    return clean ? `/${clean}` : "";
  }

  private async mapHttpError(
    res: Response,
    fallbackPrefix: string,
  ): Promise<CloudStorageError> {
    const errText = await res.text().catch(() => "");
    if (res.status === 401) {
      return new CloudStorageError(
        "AUTH_EXPIRED",
        "Dropbox session expired or revoked. Please reconnect.",
        { status: res.status },
      );
    }
    if (res.status === 429) {
      return new CloudStorageError(
        "RATE_LIMIT",
        "Dropbox API rate limit exceeded. Please wait before retrying.",
        { status: res.status, retryAfterSec: parseRetryAfter(res) },
      );
    }
    if (res.status === 409) {
      if (isDropboxConflict(errText)) {
        return new CloudStorageError(
          "CONFLICT",
          "Remote file was modified by another device (Dropbox rev conflict).",
          { status: res.status },
        );
      }
      if (isDropboxPathNotFound(errText)) {
        return new CloudStorageError(
          "NOT_FOUND",
          "File not found on Dropbox.",
          { status: res.status },
        );
      }
    }
    return new CloudStorageError(
      res.status >= 500 ? "NETWORK" : "UNKNOWN",
      `${fallbackPrefix}: ${errText || res.statusText}`,
      { status: res.status },
    );
  }

  async readFile(path: string, signal?: AbortSignal): Promise<string> {
    const { content } = await this.readFileWithMeta(path, signal);
    return content;
  }

  async readFileWithMeta(
    path: string,
    signal?: AbortSignal,
  ): Promise<ReadFileResult> {
    const auth = await this.getValidAuth();
    if (!auth) {
      throw new CloudStorageError("AUTH_EXPIRED", "Dropbox is not connected.");
    }

    const dbxPath = this.normalizePath(path);
    const res = await fetch(DROPBOX_ENDPOINTS.FILES_DOWNLOAD, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Dropbox-API-Arg": JSON.stringify({ path: dbxPath }),
      },
      signal,
    });

    if (!res.ok) {
      throw await this.mapHttpError(res, "Failed to read file from Dropbox");
    }

    let rev: string | undefined;
    let updatedAt: number | undefined;
    const metaHeader = res.headers.get("Dropbox-API-Result");
    if (metaHeader) {
      try {
        const meta = JSON.parse(metaHeader) as {
          rev?: string;
          server_modified?: string;
        };
        rev = meta.rev;
        if (meta.server_modified) {
          const parsed = new Date(meta.server_modified).getTime();
          if (Number.isFinite(parsed)) updatedAt = parsed;
        }
      } catch {
        // Ignore malformed optional metadata header
      }
    }

    const content = await res.text();
    return { content, rev, updatedAt };
  }

  async writeFile(
    path: string,
    content: string,
    options?: WriteFileOptions,
  ): Promise<WriteFileResult> {
    const auth = await this.getValidAuth();
    if (!auth) {
      throw new CloudStorageError("AUTH_EXPIRED", "Dropbox is not connected.");
    }

    const dbxPath = this.normalizePath(path);
    const writeMode = options?.expectedRev
      ? { ".tag": "update", update: options.expectedRev }
      : "overwrite";

    const res = await fetch(DROPBOX_ENDPOINTS.FILES_UPLOAD, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Dropbox-API-Arg": JSON.stringify({
          path: dbxPath,
          mode: writeMode,
          autorename: false,
          mute: true,
        }),
        "Content-Type": "application/octet-stream",
      },
      body: new Blob([content]),
      signal: options?.signal,
    });

    if (!res.ok) {
      throw await this.mapHttpError(res, "Failed to write file to Dropbox");
    }

    const data = (await res.json()) as {
      rev?: string;
      size?: number;
      server_modified?: string;
    };
    return {
      rev: data.rev || "",
      updatedAt: data.server_modified
        ? new Date(data.server_modified).getTime()
        : Date.now(),
      size: data.size,
    };
  }

  async deleteFile(path: string, options?: DeleteFileOptions): Promise<void> {
    const auth = await this.getValidAuth();
    if (!auth) {
      throw new CloudStorageError("AUTH_EXPIRED", "Dropbox is not connected.");
    }

    const dbxPath = this.normalizePath(path);
    const body: Record<string, unknown> = { path: dbxPath };
    if (options?.expectedRev) {
      body.parent_rev = options.expectedRev;
    }

    const res = await fetch(DROPBOX_ENDPOINTS.FILES_DELETE, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: options?.signal,
    });

    if (!res.ok) {
      const mapped = await this.mapHttpError(
        res,
        "Failed to delete file from Dropbox",
      );
      if (mapped.code === "NOT_FOUND") return;
      throw mapped;
    }
  }

  async listFiles(
    folderPath = "",
    signal?: AbortSignal,
  ): Promise<StorageItem[]> {
    const auth = await this.getValidAuth();
    if (!auth) {
      throw new CloudStorageError("AUTH_EXPIRED", "Dropbox is not connected.");
    }

    const dbxPath = this.normalizePath(folderPath);
    const allEntries: DropboxListEntry[] = [];

    let res = await fetch(DROPBOX_ENDPOINTS.FILES_LIST_FOLDER, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${auth.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        path: dbxPath,
        recursive: false,
        include_media_info: false,
        include_deleted: false,
      }),
      signal,
    });

    if (!res.ok) {
      const mapped = await this.mapHttpError(
        res,
        "Failed to list Dropbox folder",
      );
      if (mapped.code === "NOT_FOUND") return [];
      throw mapped;
    }

    let data = (await res.json()) as DropboxListResponse;
    allEntries.push(...(data.entries || []));

    while (data.has_more && data.cursor) {
      res = await fetch(`${DROPBOX_ENDPOINTS.FILES_LIST_FOLDER}/continue`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cursor: data.cursor }),
        signal,
      });

      if (!res.ok) {
        throw await this.mapHttpError(res, "Failed to paginate Dropbox folder");
      }

      data = (await res.json()) as DropboxListResponse;
      allEntries.push(...(data.entries || []));
    }

    return allEntries.map((e) => ({
      id: e.path_display,
      name: e.name,
      path: e.path_display.replace(/^\/+/, ""),
      type: e[".tag"],
      rev: e.rev,
      size: e.size,
      updatedAt: e.server_modified
        ? new Date(e.server_modified).getTime()
        : undefined,
    }));
  }
}

export const dropboxAdapter = new DropboxAdapter();
