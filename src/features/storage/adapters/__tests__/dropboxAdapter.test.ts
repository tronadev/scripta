import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ICloudAuthRepository } from "../../../../core/persistence/types";
import { DropboxAdapter } from "../dropboxAdapter";
import { CloudStorageError, type DropboxAuthData } from "../../types/storage.types";

function createMemoryAuthRepo(initial?: DropboxAuthData): ICloudAuthRepository {
  const store = new Map<string, unknown>();
  if (initial) store.set("dropbox_auth", initial);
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

describe("DropboxAdapter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it("rejects OAuth callback when CSRF state mismatches", async () => {
    sessionStorage.setItem("dropbox_pkce_verifier", "verifier-123");
    sessionStorage.setItem("dropbox_oauth_state", "dropbox:expected");

    const adapter = new DropboxAdapter(createMemoryAuthRepo());
    await expect(
      adapter.handleAuthCallback("code-123", "dropbox:tampered"),
    ).rejects.toThrow(/state mismatch/i);
  });

  it("sends CAS update mode and maps 409 conflict to CloudStorageError(CONFLICT)", async () => {
    const authRepo = createMemoryAuthRepo({
      accessToken: "tok",
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    const adapter = new DropboxAdapter(authRepo);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error_summary: "path/conflict/file/.." }), {
        status: 409,
      }),
    );

    await expect(
      adapter.writeFile("workspaces/ws-1.scripta.json", "{}", {
        expectedRev: "rev-old",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" } satisfies Partial<CloudStorageError>);

    const callInit = fetchSpy.mock.calls[0]?.[1];
    const headers = (callInit?.headers ?? {}) as Record<string, string>;
    const apiArg = JSON.parse(headers["Dropbox-API-Arg"]);
    expect(apiArg.mode).toEqual({ ".tag": "update", update: "rev-old" });
  });

  it("paginates list_folder/continue and throws on 401 instead of returning empty list", async () => {
    const authRepo = createMemoryAuthRepo({
      accessToken: "tok",
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    const adapter = new DropboxAdapter(authRepo);

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            entries: [
              { ".tag": "file", name: "a.json", path_display: "/workspaces/a.json", rev: "r1" },
            ],
            has_more: true,
            cursor: "cur-1",
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            entries: [
              { ".tag": "file", name: "b.json", path_display: "/workspaces/b.json", rev: "r2" },
            ],
            has_more: false,
          }),
          { status: 200 },
        ),
      );

    const items = await adapter.listFiles("workspaces");
    expect(items.map((i) => i.name)).toEqual(["a.json", "b.json"]);
    expect(items.map((i) => i.rev)).toEqual(["r1", "r2"]);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 }),
    );
    await expect(adapter.listFiles("workspaces")).rejects.toMatchObject({
      code: "AUTH_EXPIRED",
    });
  });

  it("returns empty list only on path/not_found", async () => {
    const authRepo = createMemoryAuthRepo({
      accessToken: "tok",
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    const adapter = new DropboxAdapter(authRepo);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error_summary: "path/not_found/." }), {
        status: 409,
      }),
    );

    expect(await adapter.listFiles("workspaces")).toEqual([]);
  });
});
