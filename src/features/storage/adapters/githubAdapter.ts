import { GITHUB_ENDPOINTS } from "../constants/storageEndpoints";
import { cloudAuthRepository } from "../../../core/persistence";
import type { ICloudAuthRepository } from "../../../core/persistence/types";
import { base64ToBuffer, bufferToBase64 } from "../../../core/utils/cryptoUtils";
import {
  CloudStorageError,
  type CloudStorageAdapter,
  type DeleteFileOptions,
  type GitHubAuthData,
  type ReadFileResult,
  type StorageItem,
  type WriteFileOptions,
  type WriteFileResult,
} from "../types/storage.types";

const GITHUB_AUTH_KEY = "github_auth";
export const GITHUB_CONTENTS_MAX_BYTES = 1_000_000; // GitHub Contents API ~1 MB practical limit

function parseRetryAfter(res: Response): number | undefined {
  const header = res.headers.get("Retry-After");
  if (!header) return undefined;
  const parsed = Number(header);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export class GitHubAdapter implements CloudStorageAdapter {
  readonly providerId = "github";
  readonly name = "GitHub";

  private cachedAuth: GitHubAuthData | null = null;
  private readonly authRepo: ICloudAuthRepository;

  constructor(authRepo: ICloudAuthRepository = cloudAuthRepository) {
    this.authRepo = authRepo;
  }

  async isAuthenticated(): Promise<boolean> {
    const auth = await this.getValidAuth();
    return auth !== null;
  }

  async getValidAuth(): Promise<GitHubAuthData | null> {
    if (!this.cachedAuth) {
      this.cachedAuth =
        await this.authRepo.load<GitHubAuthData>(GITHUB_AUTH_KEY);
    }
    return this.cachedAuth;
  }

  async configure(
    token: string,
    owner: string,
    repo: string,
    branch = "main",
  ): Promise<GitHubAuthData> {
    const cleanToken = token.trim();
    const cleanOwner = owner.trim();
    const cleanRepo = repo.trim();
    const cleanBranch = branch.trim() || "main";

    const userRes = await fetch(GITHUB_ENDPOINTS.USER, {
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: "application/vnd.github+json",
      },
    });

    if (!userRes.ok) {
      throw new CloudStorageError(
        "AUTH_EXPIRED",
        "Invalid GitHub Personal Access Token. Please check token permissions.",
        { status: userRes.status },
      );
    }

    const userData = (await userRes.json()) as { login: string };

    const repoRes = await fetch(GITHUB_ENDPOINTS.REPO(cleanOwner, cleanRepo), {
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: "application/vnd.github+json",
      },
    });

    if (!repoRes.ok) {
      throw new CloudStorageError(
        repoRes.status === 404 ? "NOT_FOUND" : "AUTH_EXPIRED",
        `Cannot access repository "${cleanOwner}/${cleanRepo}". Ensure it exists and token has access.`,
        { status: repoRes.status },
      );
    }

    const authData: GitHubAuthData = {
      personalAccessToken: cleanToken,
      owner: cleanOwner,
      repo: cleanRepo,
      branch: cleanBranch,
      userLogin: userData.login,
    };

    this.cachedAuth = authData;
    await this.authRepo.save(GITHUB_AUTH_KEY, authData);
    return authData;
  }

  async disconnect(): Promise<void> {
    this.cachedAuth = null;
    await this.authRepo.delete(GITHUB_AUTH_KEY);
  }

  private normalizePath(path: string): string {
    return path.trim().replace(/^\/+/, "");
  }

  private async mapHttpError(
    res: Response,
    fallbackPrefix: string,
  ): Promise<CloudStorageError> {
    const errText = await res.text().catch(() => "");
    if (res.status === 401) {
      return new CloudStorageError(
        "AUTH_EXPIRED",
        "GitHub token is invalid or expired. Please reconnect.",
        { status: res.status },
      );
    }
    if (res.status === 403) {
      const isRateLimit =
        res.headers.get("X-RateLimit-Remaining") === "0" ||
        errText.toLowerCase().includes("rate limit");
      if (isRateLimit) {
        return new CloudStorageError(
          "RATE_LIMIT",
          "GitHub API rate limit exceeded. Please wait before retrying.",
          { status: res.status, retryAfterSec: parseRetryAfter(res) },
        );
      }
      return new CloudStorageError(
        "AUTH_EXPIRED",
        `GitHub access forbidden: ${errText || "Check repository token scopes."}`,
        { status: res.status },
      );
    }
    if (res.status === 429) {
      return new CloudStorageError(
        "RATE_LIMIT",
        "GitHub API rate limit exceeded. Please wait before retrying.",
        { status: res.status, retryAfterSec: parseRetryAfter(res) },
      );
    }
    if (res.status === 404) {
      return new CloudStorageError(
        "NOT_FOUND",
        "File or folder not found on GitHub.",
        { status: res.status },
      );
    }
    if (
      res.status === 409 ||
      (res.status === 422 && errText.toLowerCase().includes("sha"))
    ) {
      return new CloudStorageError(
        "CONFLICT",
        "Remote file was modified by another commit (GitHub SHA conflict).",
        { status: res.status },
      );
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
      throw new CloudStorageError("AUTH_EXPIRED", "GitHub is not connected.");
    }

    const cleanPath = this.normalizePath(path);
    const branchQuery = auth.branch
      ? `?ref=${encodeURIComponent(auth.branch)}&_t=${Date.now()}`
      : `?_t=${Date.now()}`;

    const res = await fetch(
      `${GITHUB_ENDPOINTS.CONTENTS(auth.owner, auth.repo, cleanPath)}${branchQuery}`,
      {
        headers: {
          Authorization: `Bearer ${auth.personalAccessToken}`,
          Accept: "application/vnd.github+json",
        },
        cache: "no-store",
        signal,
      },
    );

    if (!res.ok) {
      throw await this.mapHttpError(res, "Failed to read file from GitHub");
    }

    const data = (await res.json()) as {
      content?: string;
      sha?: string;
      type?: string;
    };
    if (typeof data.content === "string") {
      const bytes = base64ToBuffer(data.content);
      return {
        content: new TextDecoder().decode(bytes),
        rev: data.sha,
      };
    }

    throw new CloudStorageError(
      "UNKNOWN",
      "Target is a directory or exceeds GitHub Contents API size limit.",
    );
  }

  async writeFile(
    path: string,
    content: string,
    options?: WriteFileOptions,
  ): Promise<WriteFileResult> {
    const auth = await this.getValidAuth();
    if (!auth) {
      throw new CloudStorageError("AUTH_EXPIRED", "GitHub is not connected.");
    }

    const encoder = new TextEncoder();
    const bytes = encoder.encode(content);
    if (bytes.byteLength > GITHUB_CONTENTS_MAX_BYTES) {
      throw new CloudStorageError(
        "PAYLOAD_TOO_LARGE",
        `Workspace size (${(bytes.byteLength / 1024).toFixed(0)} KB) exceeds the 1 MB limit of the GitHub Contents API.`,
      );
    }

    const cleanPath = this.normalizePath(path);
    const branch = auth.branch || "main";

    // Use expectedRev directly for atomic CAS without an extra listFiles round-trip.
    // Only look up the current SHA when no expectedRev is provided (initial upload / force overwrite).
    let existingSha: string | undefined = options?.expectedRev;
    if (!existingSha) {
      const folder = cleanPath.includes("/")
        ? cleanPath.substring(0, cleanPath.lastIndexOf("/"))
        : "";
      const targetName = cleanPath.split("/").pop();
      const items = await this.listFiles(folder, options?.signal);
      const matched = items.find(
        (i) => i.path === cleanPath || i.name === targetName,
      );
      existingSha = matched?.rev ?? matched?.id;
    }

    const base64Content = bufferToBase64(bytes);

    const bodyPayload: Record<string, unknown> = {
      message: `sync: update ${cleanPath} via Scripta`,
      content: base64Content,
      branch,
    };
    if (existingSha) {
      bodyPayload.sha = existingSha;
    }

    const res = await fetch(
      GITHUB_ENDPOINTS.CONTENTS(auth.owner, auth.repo, cleanPath),
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${auth.personalAccessToken}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
        signal: options?.signal,
      },
    );

    if (!res.ok) {
      throw await this.mapHttpError(res, "Failed to write file to GitHub");
    }

    const data = (await res.json()) as {
      content?: { sha?: string; size?: number };
    };
    return {
      rev: data.content?.sha || "",
      updatedAt: Date.now(),
      size: data.content?.size ?? bytes.byteLength,
    };
  }

  async deleteFile(path: string, options?: DeleteFileOptions): Promise<void> {
    const auth = await this.getValidAuth();
    if (!auth) {
      throw new CloudStorageError("AUTH_EXPIRED", "GitHub is not connected.");
    }

    const cleanPath = this.normalizePath(path);
    const branch = auth.branch || "main";

    let sha = options?.expectedRev;
    if (!sha) {
      const folder = cleanPath.includes("/")
        ? cleanPath.substring(0, cleanPath.lastIndexOf("/"))
        : "";
      const targetName = cleanPath.split("/").pop();
      const items = await this.listFiles(folder, options?.signal);
      const matched = items.find(
        (i) => i.path === cleanPath || i.name === targetName,
      );
      if (!matched) return;
      sha = matched.rev ?? matched.id;
    }

    const res = await fetch(
      GITHUB_ENDPOINTS.CONTENTS(auth.owner, auth.repo, cleanPath),
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${auth.personalAccessToken}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: `sync: delete ${cleanPath} via Scripta`,
          sha,
          branch,
        }),
        signal: options?.signal,
      },
    );

    if (!res.ok) {
      const mapped = await this.mapHttpError(
        res,
        "Failed to delete file from GitHub",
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
      throw new CloudStorageError("AUTH_EXPIRED", "GitHub is not connected.");
    }

    const cleanPath = this.normalizePath(folderPath);
    const branch = auth.branch || "main";
    const url = `${GITHUB_ENDPOINTS.CONTENTS(auth.owner, auth.repo, cleanPath)}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${auth.personalAccessToken}`,
        Accept: "application/vnd.github+json",
        "If-None-Match": "",
      },
      cache: "no-store",
      signal,
    });

    if (!res.ok) {
      const mapped = await this.mapHttpError(
        res,
        "Failed to list GitHub repository contents",
      );
      if (mapped.code === "NOT_FOUND") return [];
      throw mapped;
    }

    const data = (await res.json()) as unknown;
    if (!Array.isArray(data)) return [];

    return (
      data as Array<{
        sha: string;
        name: string;
        path: string;
        type: string;
        size?: number;
      }>
    ).map((item) => ({
      id: item.sha,
      rev: item.sha,
      name: item.name,
      path: item.path,
      type: item.type === "dir" ? "folder" : "file",
      size: item.size,
    }));
  }
}

export const githubAdapter = new GitHubAdapter();
