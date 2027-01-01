import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  clearSessionTabs: vi.fn().mockResolvedValue(undefined),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
  loadWorkspaces: vi.fn().mockResolvedValue([]),
  saveWorkspace: vi.fn().mockResolvedValue(undefined),
  deleteWorkspace: vi.fn().mockResolvedValue(undefined),
  saveActiveWorkspaceId: vi.fn().mockResolvedValue(undefined),
  loadActiveWorkspaceId: vi.fn().mockResolvedValue(null),
}));

import { useSettingsStore } from "../../../settings/store/settingsStore";
import { useWorkspaceStore } from "../../../workspace/store/workspaceStore";
import { useCloudStorageStore } from "../../store/cloudStorageStore";
import { useSyncRuntimeStore } from "../../store/syncRuntimeStore";
import { cloudProviderRegistry } from "../../registry/cloudProviderRegistry";
import {
  CloudStorageError,
  type CloudProviderDescriptor,
} from "../../types/storage.types";
import { AutoSyncScheduler } from "../autoSyncScheduler";

const realSetTimeout = globalThis.setTimeout;

async function waitForCondition(
  predicate: () => boolean,
  maxSteps = 200,
): Promise<void> {
  for (let i = 0; i < maxSteps; i++) {
    if (predicate()) return;
    await vi.advanceTimersByTimeAsync(0);
    await new Promise<void>((resolve) => {
      realSetTimeout(resolve, 1);
    });
  }
}

describe("AutoSyncScheduler", () => {
  let scheduler: AutoSyncScheduler;
  let writeMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    scheduler = new AutoSyncScheduler();
    writeMock = vi.fn().mockResolvedValue({
      rev: "rev-1",
      updatedAt: Date.now(),
      size: 100,
    });

    const mockDescriptor: CloudProviderDescriptor = {
      id: "mock-cloud",
      name: "MockCloud",
      shortDescription: "test",
      aboutDetails: "test",
      capabilities: {
        supportsOAuthCallback: false,
        supportsCasWrite: true,
        supportsVersionHistory: false,
      },
      adapter: {
        providerId: "mock-cloud",
        name: "MockCloud",
        isAuthenticated: async () => true,
        disconnect: async () => {},
        readFile: async () => "",
        readFileWithMeta: async () => ({ content: "" }),
        writeFile: writeMock as CloudProviderDescriptor["adapter"]["writeFile"],
        deleteFile: async () => {},
        listFiles: async () => [],
      },
      getConnectionSummary: async () => ({ connected: true }),
    };

    cloudProviderRegistry.register(mockDescriptor);
    useCloudStorageStore.setState({
      providers: { "mock-cloud": { connected: true } },
    });
    useSettingsStore.setState({
      settings: {
        ...useSettingsStore.getState().settings,
        cloudAutoSyncEnabled: true,
        cloudAutoSyncIntervalSec: 60,
        cloudAutoSyncProviderId: "mock-cloud",
      },
    });
    useWorkspaceStore.setState({
      activeWorkspaceId: "ws-1",
      isLoading: false,
      workspaces: [
        {
          id: "ws-1",
          name: "Test WS",
          createdAt: 1000,
          updatedAt: 1000,
          localRevision: 2,
          activeTabId: null,
          tabs: [],
        },
      ],
    });
    useSyncRuntimeStore.setState({ byWorkspace: {} });
  });

  afterEach(() => {
    scheduler.dispose();
    vi.useRealTimers();
  });

  it("syncs dirty workspace after interval and pauses cleanly on CONFLICT", async () => {
    const wsWrites = () =>
      writeMock.mock.calls.filter(
        (c) => c[0] === "workspaces/ws-1.scripta.json",
      );

    scheduler.start();

    await vi.advanceTimersByTimeAsync(60_000);
    await waitForCondition(
      () =>
        wsWrites().length >= 1 &&
        Boolean(
          useWorkspaceStore.getState().workspaces[0].syncMetaByProvider?.[
            "mock-cloud"
          ]?.baseRemoteRev,
        ),
    );
    expect(wsWrites()).toHaveLength(1);
    expect(
      useWorkspaceStore.getState().workspaces[0].syncMetaByProvider?.["mock-cloud"]
        ?.baseRemoteRev,
    ).toBe("rev-1");

    // Simulate local edit + remote 409 CONFLICT
    writeMock.mockRejectedValueOnce(
      new CloudStorageError("CONFLICT", "SHA mismatch"),
    );
    await useWorkspaceStore.getState().renameWorkspace("ws-1", "Edited Name");
    const callsBeforeConflict = wsWrites().length;
    await vi.advanceTimersByTimeAsync(60_000);
    await waitForCondition(
      () =>
        useSyncRuntimeStore.getState().byWorkspace["ws-1"]?.phase === "conflict",
    );

    expect(wsWrites().length).toBe(callsBeforeConflict + 1);
    expect(
      useSyncRuntimeStore.getState().byWorkspace["ws-1"]?.phase,
    ).toBe("conflict");
    expect(
      useWorkspaceStore.getState().workspaces[0].syncMetaByProvider?.["mock-cloud"]
        ?.status,
    ).toBe("conflict");

    // Subsequent ticks MUST stay paused while conflicted
    const callsAfterConflict = wsWrites().length;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(wsWrites().length).toBe(callsAfterConflict);
  });

  it("keeps edits dirty when localRevision advances during an in-flight upload", async () => {
    let resolveUpload:
      | ((val: { rev: string; updatedAt: number; size: number }) => void)
      | undefined;
    let markStarted!: () => void;
    const uploadStarted = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    writeMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveUpload = resolve;
          markStarted();
        }),
    );

    scheduler.start();
    const cyclePromise = scheduler.runCycle();
    await uploadStarted;

    // User edits while upload is still in flight
    await useWorkspaceStore.getState().renameWorkspace("ws-1", "Concurrent Edit");

    expect(resolveUpload).toBeDefined();
    resolveUpload!({ rev: "rev-flight", updatedAt: Date.now(), size: 120 });
    await cyclePromise;

    const ws = useWorkspaceStore.getState().workspaces[0];
    expect(
      ws.syncMetaByProvider?.["mock-cloud"]?.lastSyncedRevision,
    ).toBeLessThan(ws.localRevision ?? 0);
    expect(useSyncRuntimeStore.getState().byWorkspace["ws-1"]?.phase).toBe(
      "dirty",
    );
  });
});
