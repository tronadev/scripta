import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ICloudAuthRepository } from "../../../../core/persistence/types";
import { GitHubAdapter, GITHUB_CONTENTS_MAX_BYTES } from "../githubAdapter";
import type { GitHubAuthData } from "../../types/storage.types";

function createMemoryAuthRepo(initial?: GitHubAuthData): ICloudAuthRepository {
  const store = new Map<string, unknown>();
  if (initial) store.set("github_auth", initial);
  return {
    async load<T>(key: string) {
      return (store.get(key) as T) ?? null;
    },
    async save<T>(key: string, data: T) {
      store.set(key, data);
    },
    async delete(key: string) {
      store.delete(key);
    },
  };
}

describe("GitHubAdapter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const auth: GitHubAuthData = {
    personalAccessToken: "ghp_test",
    owner: "tronadev",
    repo: "scripta-sync",
    branch: "main",
  };

  it("uses expectedRev directly for CAS write without calling listFiles and maps 409 to CONFLICT", async () => {
    const adapter = new GitHubAdapter(createMemoryAuthRepo(auth));
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ message: "sha mismatch" }), { status: 409 }),
    );

    await expect(
      adapter.writeFile("workspaces/ws-1.scripta.json", "Xin chào 🚀", {
        expectedRev: "sha-old",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
    expect(body.sha).toBe("sha-old");
  });

  it("throws PAYLOAD_TOO_LARGE when content exceeds GitHub Contents API limit", async () => {
    const adapter = new GitHubAdapter(createMemoryAuthRepo(auth));
    const huge = "x".repeat(GITHUB_CONTENTS_MAX_BYTES + 10);
    await expect(
      adapter.writeFile("workspaces/huge.scripta.json", huge),
    ).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE" });
  });

  it("does not swallow 401/403 rate-limit errors in listFiles, returns [] only on 404", async () => {
    const adapter = new GitHubAdapter(createMemoryAuthRepo(auth));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Not Found", { status: 404 }),
    );
    expect(await adapter.listFiles("workspaces")).toEqual([]);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("API rate limit exceeded", {
        status: 403,
        headers: { "X-RateLimit-Remaining": "0" },
      }),
    );
    await expect(adapter.listFiles("workspaces")).rejects.toMatchObject({
      code: "RATE_LIMIT",
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Bad credentials", { status: 401 }),
    );
    await expect(adapter.listFiles("workspaces")).rejects.toMatchObject({
      code: "AUTH_EXPIRED",
    });
  });

  it("reads Unicode content and returns sha as rev via readFileWithMeta", async () => {
    const adapter = new GitHubAdapter(createMemoryAuthRepo(auth));
    const original = JSON.stringify({ title: "Ghi chú tiếng Việt 🔐" });
    const bytes = new TextEncoder().encode(original);
    const base64 = btoa(String.fromCharCode(...bytes));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ content: base64, sha: "abc-sha" }), {
        status: 200,
      }),
    );

    const res = await adapter.readFileWithMeta("workspaces/ws-1.scripta.json");
    expect(res.content).toBe(original);
    expect(res.rev).toBe("abc-sha");
  });
});
