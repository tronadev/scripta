import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type {
  CloudStorageAdapter,
} from "../../types/storage.types";
import type { SyncedWorkspaceFileInfo } from "../../services/workspaceSyncService";
import { useRemoteWorkspaces } from "../useRemoteWorkspaces";

const listRemoteWorkspacesMock = vi.fn<
  (
    adapter: CloudStorageAdapter,
    signal?: AbortSignal,
  ) => Promise<SyncedWorkspaceFileInfo[]>
>();

vi.mock("../../services/workspaceSyncService", () => ({
  workspaceSyncService: {
    listRemoteWorkspaces: (
      adapter: CloudStorageAdapter,
      signal?: AbortSignal,
    ) => listRemoteWorkspacesMock(adapter, signal),
  },
}));

function makeAdapter(providerId: string): CloudStorageAdapter {
  return {
    providerId,
    name: providerId,
    isAuthenticated: vi.fn().mockResolvedValue(true),
    disconnect: vi.fn().mockResolvedValue(undefined),
    readFile: vi.fn(),
    readFileWithMeta: vi.fn(),
    writeFile: vi.fn(),
    deleteFile: vi.fn(),
    listFiles: vi.fn().mockResolvedValue([]),
  };
}

function makeFile(
  workspaceId: string,
  name: string,
  path = `/workspaces/${workspaceId}.json`,
): SyncedWorkspaceFileInfo {
  return {
    name,
    fileName: `${workspaceId}.json`,
    workspaceId,
    path,
    isEncrypted: false,
    schemaVersion: 2,
    updatedAt: 1000,
    tabCount: 2,
    size: 512,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useRemoteWorkspaces", () => {
  beforeEach(() => {
    listRemoteWorkspacesMock.mockReset();
  });

  it("does not fetch when closed, disconnected, or shouldFetch is false", () => {
    const adapter = makeAdapter("dropbox");

    const { rerender } = renderHook(
      (props: {
        isOpen: boolean;
        isConnected: boolean;
        shouldFetch: boolean;
      }) =>
        useRemoteWorkspaces({
          providerId: "dropbox",
          adapter,
          ...props,
        }),
      {
        initialProps: { isOpen: false, isConnected: true, shouldFetch: true },
      },
    );
    expect(listRemoteWorkspacesMock).not.toHaveBeenCalled();

    rerender({ isOpen: true, isConnected: false, shouldFetch: true });
    expect(listRemoteWorkspacesMock).not.toHaveBeenCalled();

    rerender({ isOpen: true, isConnected: true, shouldFetch: false });
    expect(listRemoteWorkspacesMock).not.toHaveBeenCalled();
  });

  it("caches remote files per provider and does not refetch on switch back", async () => {
    const dropboxAdapter = makeAdapter("dropbox");
    const githubAdapter = makeAdapter("github");
    const dropboxFiles = [makeFile("ws-1", "Dropbox WS")];
    const githubFiles = [makeFile("ws-2", "GitHub WS")];

    listRemoteWorkspacesMock.mockImplementation(async (adapter) =>
      adapter.providerId === "dropbox" ? dropboxFiles : githubFiles,
    );

    const { result, rerender } = renderHook(
      ({
        providerId,
        adapter,
      }: {
        providerId: string;
        adapter: CloudStorageAdapter;
      }) =>
        useRemoteWorkspaces({
          isOpen: true,
          providerId,
          adapter,
          isConnected: true,
          shouldFetch: true,
        }),
      { initialProps: { providerId: "dropbox", adapter: dropboxAdapter } },
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.files).toEqual(dropboxFiles);
    expect(listRemoteWorkspacesMock).toHaveBeenCalledTimes(1);

    rerender({ providerId: "github", adapter: githubAdapter });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.files).toEqual(githubFiles);
    expect(listRemoteWorkspacesMock).toHaveBeenCalledTimes(2);

    // Switch back to Dropbox — served immediately from cache
    rerender({ providerId: "dropbox", adapter: dropboxAdapter });
    expect(result.current.status).toBe("ready");
    expect(result.current.files).toEqual(dropboxFiles);
    expect(listRemoteWorkspacesMock).toHaveBeenCalledTimes(2);
  });

  it("aborts superseded refresh requests and ignores late responses", async () => {
    const adapter = makeAdapter("dropbox");
    const first = deferred<SyncedWorkspaceFileInfo[]>();
    const second = deferred<SyncedWorkspaceFileInfo[]>();
    const signals: Array<AbortSignal | undefined> = [];

    listRemoteWorkspacesMock.mockImplementation((_adapter, signal) => {
      signals.push(signal);
      return signals.length === 1 ? first.promise : second.promise;
    });

    const { result } = renderHook(() =>
      useRemoteWorkspaces({
        isOpen: true,
        providerId: "dropbox",
        adapter,
        isConnected: true,
        shouldFetch: true,
      }),
    );

    await waitFor(() => expect(listRemoteWorkspacesMock).toHaveBeenCalledTimes(1));

    let refreshPromise!: Promise<unknown>;
    act(() => {
      refreshPromise = result.current.refresh();
    });

    expect(signals[0]?.aborted).toBe(true);
    expect(listRemoteWorkspacesMock).toHaveBeenCalledTimes(2);

    const freshFiles = [makeFile("ws-new", "Latest")];
    await act(async () => {
      second.resolve(freshFiles);
      await refreshPromise;
    });

    expect(result.current.status).toBe("ready");
    expect(result.current.files).toEqual(freshFiles);

    // Late stale response must not overwrite latest data
    await act(async () => {
      first.resolve([makeFile("ws-old", "Stale")]);
      await Promise.resolve();
    });

    expect(result.current.files).toEqual(freshFiles);
  });

  it("separates initial error from empty state and keeps cached files on refresh error", async () => {
    const adapter = makeAdapter("github");
    listRemoteWorkspacesMock.mockRejectedValueOnce(new Error("Network offline"));

    const { result } = renderHook(() =>
      useRemoteWorkspaces({
        isOpen: true,
        providerId: "github",
        adapter,
        isConnected: true,
        shouldFetch: true,
      }),
    );

    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.files).toEqual([]);
    expect(result.current.error).toBe("Network offline");

    // Retry succeeds
    const loadedFiles = [makeFile("ws-1", "Recovered")];
    listRemoteWorkspacesMock.mockResolvedValueOnce(loadedFiles);
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.files).toEqual(loadedFiles);

    // Background refresh fails — cached files stay intact
    listRemoteWorkspacesMock.mockRejectedValueOnce(new Error("Rate limited"));
    let refreshResult!: { ok: boolean; error?: string; hadCachedFiles: boolean };
    await act(async () => {
      refreshResult = await result.current.refresh();
    });
    expect(refreshResult).toEqual({
      ok: false,
      error: "Rate limited",
      hadCachedFiles: true,
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.files).toEqual(loadedFiles);
    expect(result.current.isRefreshing).toBe(false);
  });

  it("removes individual files and invalidates provider cache cleanly", async () => {
    const adapter = makeAdapter("dropbox");
    const files = [makeFile("ws-1", "One"), makeFile("ws-2", "Two")];
    listRemoteWorkspacesMock.mockResolvedValue(files);

    const { result } = renderHook(() =>
      useRemoteWorkspaces({
        isOpen: true,
        providerId: "dropbox",
        adapter,
        isConnected: true,
        shouldFetch: true,
      }),
    );

    await waitFor(() => expect(result.current.status).toBe("ready"));

    act(() => {
      result.current.removeFile("dropbox", files[0].path);
    });
    expect(result.current.files).toEqual([files[1]]);

    act(() => {
      result.current.invalidateProvider("dropbox");
    });

    expect(result.current.status).toBe("idle");
    expect(result.current.files).toEqual([]);

    await act(async () => {
      await result.current.refresh();
    });
    expect(listRemoteWorkspacesMock).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("ready");
  });
});
