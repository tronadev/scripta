export interface CacheFetchOptions {
  /** When true, never touches the network; returns null on cache miss. */
  cacheOnly?: boolean;
  /** Optional override for dependency injection in tests. */
  cacheStorage?: CacheStorage;
}

function resolveCacheStorage(override?: CacheStorage): CacheStorage | undefined {
  if (override) return override;
  if (typeof window !== "undefined" && "caches" in window) {
    return window.caches;
  }
  return undefined;
}

/**
 * Cache-first fetch helper backed by browser CacheStorage so optional assets
 * behave identically in Vite dev mode and installed production PWAs.
 */
export async function fetchWithCache(
  cacheName: string,
  url: string,
  options: CacheFetchOptions = {},
): Promise<Response | null> {
  const storage = resolveCacheStorage(options.cacheStorage);

  if (storage) {
    try {
      const cache = await storage.open(cacheName);
      const cached = await cache.match(url);
      if (cached) {
        return cached;
      }
    } catch {
      // Proceed to network fallback if CacheStorage read fails
    }
  }

  if (options.cacheOnly) {
    return null;
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url} (HTTP ${response.status})`);
  }

  if (storage) {
    try {
      const cache = await storage.open(cacheName);
      await cache.put(url, response.clone());
    } catch {
      // Ignore quota or opaque storage errors while still returning response
    }
  }

  return response;
}

export async function fetchTextWithCache(
  cacheName: string,
  url: string,
  options: CacheFetchOptions = {},
): Promise<string | null> {
  const response = await fetchWithCache(cacheName, url, options);
  if (!response) return null;
  return response.text();
}

export async function hasAllCachedUrls(
  cacheName: string,
  urls: readonly string[],
  cacheStorage?: CacheStorage,
): Promise<boolean> {
  const storage = resolveCacheStorage(cacheStorage);
  if (!storage || urls.length === 0) return false;

  try {
    const cache = await storage.open(cacheName);
    for (const url of urls) {
      const match = await cache.match(url);
      if (!match) return false;
    }
    return true;
  } catch {
    return false;
  }
}
