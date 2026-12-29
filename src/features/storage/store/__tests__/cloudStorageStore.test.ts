import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cloudProviderRegistry } from "../../registry/cloudProviderRegistry";
import { useCloudStorageStore } from "../cloudStorageStore";
import type { CloudProviderDescriptor } from "../../types/storage.types";

function makeDescriptor(
  id: string,
  getConnectionSummary: CloudProviderDescriptor["getConnectionSummary"],
): CloudProviderDescriptor {
  return {
    id,
    name: id,
    shortDescription: id,
    aboutDetails: id,
    capabilities: {
      supportsOAuthCallback: false,
      supportsCasWrite: true,
      supportsVersionHistory: false,
    },
    adapter: {
      providerId: id,
      name: id,
      isAuthenticated: vi.fn().mockResolvedValue(false),
      disconnect: vi.fn().mockResolvedValue(undefined),
      readFile: vi.fn(),
      readFileWithMeta: vi.fn(),
      writeFile: vi.fn(),
      deleteFile: vi.fn(),
      listFiles: vi.fn().mockResolvedValue([]),
    },
    getConnectionSummary,
  };
}

describe("useCloudStorageStore", () => {
  let savedProviders: CloudProviderDescriptor[];

  beforeEach(() => {
    savedProviders = cloudProviderRegistry.getAll();
    cloudProviderRegistry.clear();
    useCloudStorageStore.setState({
      providers: {},
      isInitialized: false,
      lastInitError: null,
    });
  });

  afterEach(() => {
    cloudProviderRegistry.clear();
    for (const descriptor of savedProviders) {
      cloudProviderRegistry.register(descriptor);
    }
  });

  it("checks providers in parallel, marks isInitialized true, and isolates errors", async () => {
    const started: string[] = [];

    cloudProviderRegistry.register(
      makeDescriptor("alpha", async () => {
        started.push("alpha");
        await new Promise((r) => setTimeout(r, 20));
        return { connected: true, label: "Alpha" };
      }),
    );

    cloudProviderRegistry.register(
      makeDescriptor("beta", async () => {
        started.push("beta");
        throw new Error("Beta failed");
      }),
    );

    await useCloudStorageStore.getState().initCloudStatus();

    const state = useCloudStorageStore.getState();
    // Both started before the first resolved (parallel execution)
    expect(started).toEqual(["alpha", "beta"]);
    expect(state.isInitialized).toBe(true);
    expect(state.providers.alpha).toEqual({ connected: true, label: "Alpha" });
    expect(state.providers.beta).toEqual({ connected: false });
    expect(state.lastInitError).toBe("Beta failed");
  });
});
