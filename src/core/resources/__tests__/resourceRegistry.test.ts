import { describe, expect, it, vi } from "vitest";
import { OptionalResourceRegistry } from "../resourceRegistry";
import type { ResourceRegistryEvent } from "../types";

function createInMemoryCacheStorage(
  initial: Record<string, Record<string, number>> = {},
) {
  const store = new Map<string, Map<string, number>>();
  for (const [name, entries] of Object.entries(initial)) {
    store.set(name, new Map(Object.entries(entries)));
  }

  return {
    keys: vi.fn(async () => Array.from(store.keys())),
    delete: vi.fn(async (name: string) => store.delete(name)),
    open: vi.fn(async (name: string) => {
      let bucket = store.get(name);
      if (!bucket) {
        bucket = new Map();
        store.set(name, bucket);
      }
      return {
        keys: vi.fn(async () =>
          Array.from(bucket!.keys()).map((url) => ({ url }) as Request),
        ),
        match: vi.fn(async (req: Request | string) => {
          const url = typeof req === "string" ? req : req.url;
          const size = bucket!.get(url);
          if (size === undefined) return undefined;
          return {
            type: "basic",
            headers: new Headers({ "content-length": String(size) }),
            clone: () => ({ blob: async () => new Blob(["x".repeat(size)]) }),
          } as unknown as Response;
        }),
        delete: vi.fn(async (req: Request | string) => {
          const url = typeof req === "string" ? req : req.url;
          return bucket!.delete(url);
        }),
      };
    }),
  } as unknown as CacheStorage;
}

describe("OptionalResourceRegistry", () => {
  it("supports OCP registration, inspection, preload progress, and reactive lifecycle events", async () => {
    const storage = createInMemoryCacheStorage({
      "engine-cache": { "https://cdn.example/engine.js": 2048 },
      "workbox-precache-v2": { "https://localhost/app.js": 100000 },
    });
    const registry = new OptionalResourceRegistry({
      getCacheStorage: () => storage,
    });

    const onAfterClear = vi.fn();
    const preload = vi.fn(async (onProgress) => {
      onProgress?.({ loadedFiles: 1, totalFiles: 2, currentFile: "a.js" });
      onProgress?.({ loadedFiles: 2, totalFiles: 2, currentFile: "b.js" });
    });

    registry.register({
      id: "custom-engine",
      name: "Custom Engine",
      description: "Test runtime",
      cacheName: "engine-cache",
      estimatedSizeLabel: "~2 KB",
      matches: (cacheName) => cacheName === "engine-cache",
      preload,
      onAfterClear,
    });

    const events: ResourceRegistryEvent[] = [];
    const unsubscribe = registry.subscribe((evt) => events.push(evt));

    const stats = await registry.inspectAll();
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({
      id: "custom-engine",
      status: "cached",
      entryCount: 1,
      estimatedBytes: 2048,
      canPreload: true,
      estimatedSizeLabel: "~2 KB",
    });

    const progressUpdates: number[] = [];
    await registry.preload("custom-engine", (p) =>
      progressUpdates.push(p.loadedFiles),
    );
    expect(progressUpdates).toEqual([1, 2]);
    expect(events).toEqual([{ type: "preloaded", id: "custom-engine" }]);

    const removed = await registry.clear("custom-engine");
    expect(removed).toBe(1);
    expect(onAfterClear).toHaveBeenCalledTimes(1);
    expect(events).toEqual([
      { type: "preloaded", id: "custom-engine" },
      { type: "cleared", id: "custom-engine" },
    ]);

    // Ensure non-registered precache remains untouched
    const precache = await storage.open("workbox-precache-v2");
    expect(await precache.keys()).toHaveLength(1);

    unsubscribe();
    await registry.clearAll();
    expect(events).toHaveLength(2);
  });

  it("isolates per-cache failures and tracks untracked cache bytes separately", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const brokenStorage = {
      keys: vi.fn(async () => ["broken-cache", "good-cache", "workbox-precache-v2"]),
      delete: vi.fn(async () => true),
      open: vi.fn(async (name: string) => {
        if (name === "broken-cache") {
          throw new Error("corrupt cache");
        }
        const entries: Record<string, number> =
          name === "good-cache"
            ? { "https://cdn.example/good.wasm": 4096 }
            : { "https://localhost/app.js": 8192 };
        return {
          keys: vi.fn(async () =>
            Object.keys(entries).map((url) => ({ url }) as Request),
          ),
          match: vi.fn(async (req: Request) => {
            const size = entries[req.url];
            return {
              type: "basic",
              headers: new Headers({ "content-length": String(size) }),
              clone: () => ({ blob: async () => new Blob(["x".repeat(size)]) }),
            } as unknown as Response;
          }),
          delete: vi.fn(async () => true),
        };
      }),
    } as unknown as CacheStorage;

    const registry = new OptionalResourceRegistry({
      getCacheStorage: () => brokenStorage,
    });
    registry.register({
      id: "good",
      name: "Good",
      description: "Test",
      cacheName: "good-cache",
      matches: (cacheName) => cacheName === "good-cache",
    });

    const summary = await registry.inspectSummary();
    expect(summary.groups[0]).toMatchObject({
      id: "good",
      status: "cached",
      entryCount: 1,
      estimatedBytes: 4096,
    });
    expect(summary.untrackedCacheBytes).toBe(8192);
    expect(summary.hasUntrackedOpaque).toBe(false);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  it("measures decoded blob size instead of compressed content-length header", async () => {
    const storage = {
      keys: vi.fn(async () => ["cdn-cache"]),
      delete: vi.fn(async () => true),
      open: vi.fn(async () => ({
        keys: vi.fn(async () => [
          { url: "https://cdn.jsdelivr.net/npm/typescript@5.8.3/lib/typescript.js" } as Request,
        ]),
        match: vi.fn(async () => ({
          type: "cors",
          // Simulate CDN exposing compressed transfer size while CORS hides content-encoding
          headers: new Headers({ "content-length": "1200" }),
          clone: () => ({
            blob: async () => new Blob(["x".repeat(9800)]),
          }),
        }) as unknown as Response),
        delete: vi.fn(async () => true),
      })),
    } as unknown as CacheStorage;

    const registry = new OptionalResourceRegistry({
      getCacheStorage: () => storage,
    });
    registry.register({
      id: "ts",
      name: "TS",
      description: "Test",
      cacheName: "cdn-cache",
      matches: (cacheName) => cacheName === "cdn-cache",
    });

    const stats = await registry.inspectAll();
    expect(stats[0].estimatedBytes).toBe(9800);
  });
});
