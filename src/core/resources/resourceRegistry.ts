import type {
  OptionalResourceDescriptor,
  ResourceCacheSummary,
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

  // Prefer decoded body size so disk usage matches navigator.storage.estimate(),
  // even when CDNs send compressed content-length or hide content-encoding via CORS.
  try {
    const blob = await response.clone().blob();
    return { bytes: blob.size, isOpaque: false };
  } catch {
    const contentLength = response.headers?.get("content-length");
    if (contentLength) {
      const parsed = Number(contentLength);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        return { bytes: parsed, isOpaque: false };
      }
    }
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

  async inspectSummary(): Promise<ResourceCacheSummary> {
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

    let untrackedCacheBytes = 0;
    let hasUntrackedOpaque = false;

    const storage = this.getCacheStorage();
    if (!storage) {
      return {
        groups: Array.from(statsMap.values()),
        untrackedCacheBytes,
        hasUntrackedOpaque,
      };
    }

    let cacheNames: string[] = [];
    try {
      cacheNames = await storage.keys();
    } catch (err) {
      console.warn("[OptionalResourceRegistry] Failed to list caches:", err);
      return {
        groups: Array.from(statsMap.values()),
        untrackedCacheBytes,
        hasUntrackedOpaque,
      };
    }

    for (const cacheName of cacheNames) {
      let cache: Cache;
      let requests: readonly Request[];
      try {
        cache = await storage.open(cacheName);
        requests = await cache.keys();
      } catch (err) {
        console.warn(
          `[OptionalResourceRegistry] Failed to open cache "${cacheName}":`,
          err,
        );
        continue;
      }

      for (const req of requests) {
        const matchedDef = defs.find((def) => def.matches(cacheName, req.url));
        const entry = matchedDef ? statsMap.get(matchedDef.id) : undefined;
        if (entry) {
          entry.entryCount += 1;
          entry.status = "cached";
        }

        try {
          const res = await cache.match(req);
          const { bytes, isOpaque } = await estimateResponseBytes(res);
          if (entry) {
            entry.estimatedBytes += bytes;
            if (isOpaque) {
              entry.hasOpaqueEntries = true;
            }
          } else {
            untrackedCacheBytes += bytes;
            if (isOpaque) {
              hasUntrackedOpaque = true;
            }
          }
        } catch (err) {
          console.warn(
            `[OptionalResourceRegistry] Failed to read entry in "${cacheName}":`,
            err,
          );
        }
      }
    }

    return {
      groups: Array.from(statsMap.values()),
      untrackedCacheBytes,
      hasUntrackedOpaque,
    };
  }

  async inspectAll(): Promise<ResourceGroupStats[]> {
    const summary = await this.inspectSummary();
    return summary.groups;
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
