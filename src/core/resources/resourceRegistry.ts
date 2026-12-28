import type {
  OptionalResourceDescriptor,
  ResourceGroupId,
  ResourceGroupStats,
  ResourceProgress,
  ResourceRegistryEvent,
  ResourceRegistryListener,
} from "./types";

async function estimateResponseBytes(
  response: Response | undefined,
): Promise<{ bytes: number; isOpaque: boolean }> {
  if (!response) return { bytes: 0, isOpaque: false };
  if (response.type === "opaque") {
    return { bytes: 0, isOpaque: true };
  }

  const contentLength = response.headers?.get("content-length");
  if (contentLength) {
    const parsed = Number(contentLength);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      return { bytes: parsed, isOpaque: false };
    }
  }

  try {
    const blob = await response.clone().blob();
    return { bytes: blob.size, isOpaque: false };
  } catch {
    return { bytes: 0, isOpaque: false };
  }
}

export interface OptionalResourceRegistryOptions {
  /** Injectable CacheStorage accessor for unit testing and non-DOM contexts. */
  getCacheStorage?: () => CacheStorage | undefined;
}

const defaultGetCacheStorage = (): CacheStorage | undefined =>
  typeof window !== "undefined" && "caches" in window
    ? window.caches
    : undefined;

/**
 * Open/Closed optional runtime & asset cache registry with reactive lifecycle
 * notifications. Decouples Settings Storage UI from concrete feature runtimes.
 */
export class OptionalResourceRegistry {
  private readonly descriptors = new Map<
    ResourceGroupId,
    OptionalResourceDescriptor
  >();
  private readonly listeners = new Set<ResourceRegistryListener>();
  private readonly getCacheStorage: () => CacheStorage | undefined;

  constructor(options: OptionalResourceRegistryOptions = {}) {
    this.getCacheStorage = options.getCacheStorage ?? defaultGetCacheStorage;
  }

  register(descriptor: OptionalResourceDescriptor): void {
    this.descriptors.set(descriptor.id, descriptor);
  }

  get(id: ResourceGroupId): OptionalResourceDescriptor | undefined {
    return this.descriptors.get(id);
  }

  getAll(): OptionalResourceDescriptor[] {
    return Array.from(this.descriptors.values());
  }

  subscribe(listener: ResourceRegistryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: ResourceRegistryEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (err) {
        console.warn("[OptionalResourceRegistry] Listener error:", err);
      }
    }
  }

  async inspectAll(): Promise<ResourceGroupStats[]> {
    const defs = this.getAll();
    const statsMap = new Map<ResourceGroupId, ResourceGroupStats>();

    for (const def of defs) {
      statsMap.set(def.id, {
        id: def.id,
        name: def.name,
        description: def.description,
        status: "not-cached",
        entryCount: 0,
        estimatedBytes: 0,
        hasOpaqueEntries: false,
        canPreload: typeof def.preload === "function",
        estimatedSizeLabel: def.estimatedSizeLabel,
      });
    }

    const storage = this.getCacheStorage();
    if (!storage) {
      return Array.from(statsMap.values());
    }

    try {
      const cacheNames = await storage.keys();
      for (const cacheName of cacheNames) {
        const cache = await storage.open(cacheName);
        const requests = await cache.keys();

        for (const req of requests) {
          const matchedDef = defs.find((def) =>
            def.matches(cacheName, req.url),
          );
          if (!matchedDef) continue;

          const entry = statsMap.get(matchedDef.id);
          if (!entry) continue;

          entry.entryCount += 1;
          entry.status = "cached";

          const res = await cache.match(req);
          const { bytes, isOpaque } = await estimateResponseBytes(res);
          entry.estimatedBytes += bytes;
          if (isOpaque) {
            entry.hasOpaqueEntries = true;
          }
        }
      }
    } catch (err) {
      console.warn("[OptionalResourceRegistry] Failed to inspect caches:", err);
    }

    return Array.from(statsMap.values());
  }

  async isCached(id: ResourceGroupId): Promise<boolean> {
    const all = await this.inspectAll();
    return all.find((item) => item.id === id)?.status === "cached";
  }

  async preload(
    id: ResourceGroupId,
    onProgress?: (progress: ResourceProgress) => void,
  ): Promise<void> {
    const def = this.descriptors.get(id);
    if (!def?.preload) {
      throw new Error(`Resource group "${id}" does not support manual preload.`);
    }
    await def.preload(onProgress);
    this.emit({ type: "preloaded", id });
  }

  async clear(
    id: ResourceGroupId,
    options: { silent?: boolean } = {},
  ): Promise<number> {
    const def = this.descriptors.get(id);
    if (!def) return 0;

    const storage = this.getCacheStorage();
    let removedCount = 0;

    if (storage) {
      if (def.cacheName) {
        try {
          const cache = await storage.open(def.cacheName);
          const keys = await cache.keys();
          removedCount += keys.length;
          await storage.delete(def.cacheName);
        } catch {
          // Ignore missing cache
        }
      }

      try {
        const cacheNames = await storage.keys();
        for (const cacheName of cacheNames) {
          if (def.cacheName && cacheName === def.cacheName) {
            continue;
          }
          const cache = await storage.open(cacheName);
          const requests = await cache.keys();
          for (const req of requests) {
            if (def.matches(cacheName, req.url)) {
              const deleted = await cache.delete(req);
              if (deleted) removedCount += 1;
            }
          }
        }
      } catch (err) {
        console.warn(
          `[OptionalResourceRegistry] Failed to clear group "${id}":`,
          err,
        );
      }
    }

    if (def.onAfterClear) {
      await def.onAfterClear();
    }

    if (!options.silent) {
      this.emit({ type: "cleared", id });
    }
    return removedCount;
  }

  async clearAll(): Promise<number> {
    let total = 0;
    for (const def of this.descriptors.values()) {
      total += await this.clear(def.id, { silent: true });
    }
    this.emit({ type: "cleared-all" });
    return total;
  }
}
