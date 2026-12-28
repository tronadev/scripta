import {
  fetchTextWithCache,
  hasAllCachedUrls,
  TS_INTELLISENSE_CACHE_NAME,
  type ResourceProgress,
} from "../../../core/resources";

export const TS_VERSION = "5.8.3";
const TS_CDN_BASE = `https://cdn.jsdelivr.net/npm/typescript@${TS_VERSION}/lib`;

export const TS_ASSET_URLS = {
  typescriptJs: `${TS_CDN_BASE}/typescript.js`,
  libEs5Dts: `${TS_CDN_BASE}/lib.es5.d.ts`,
  libWebworkerDts: `${TS_CDN_BASE}/lib.webworker.d.ts`,
} as const;

const ALL_ASSET_ENTRIES: ReadonlyArray<{ label: string; url: string }> = [
  { label: "typescript.js", url: TS_ASSET_URLS.typescriptJs },
  { label: "lib.es5.d.ts", url: TS_ASSET_URLS.libEs5Dts },
  { label: "lib.webworker.d.ts", url: TS_ASSET_URLS.libWebworkerDts },
];

export interface TsIntelliSenseAssetBundle {
  typescriptJs: string;
  libEs5Dts: string;
  libWebworkerDts: string;
}

export async function areTsIntelliSenseAssetsCached(): Promise<boolean> {
  return hasAllCachedUrls(
    TS_INTELLISENSE_CACHE_NAME,
    ALL_ASSET_ENTRIES.map((e) => e.url),
  );
}

/**
 * Explicitly downloads and stores TypeScript compiler + minimal Worker libs
 * into CacheStorage when the user clicks "Preload" or enables TS Engine.
 */
export async function preloadTsIntelliSenseAssets(
  onProgress?: (progress: ResourceProgress) => void,
): Promise<void> {
  const totalFiles = ALL_ASSET_ENTRIES.length;
  let bytesLoaded = 0;

  for (let i = 0; i < totalFiles; i++) {
    const entry = ALL_ASSET_ENTRIES[i];
    onProgress?.({
      loadedFiles: i,
      totalFiles,
      currentFile: entry.label,
      bytesLoaded,
    });
    const text = await fetchTextWithCache(
      TS_INTELLISENSE_CACHE_NAME,
      entry.url,
      { cacheOnly: false },
    );
    if (!text) {
      throw new Error(`Failed to download ${entry.label}.`);
    }
    bytesLoaded += text.length;
    onProgress?.({
      loadedFiles: i + 1,
      totalFiles,
      currentFile: entry.label,
      bytesLoaded,
    });
  }
}

/**
 * Loads TypeScript assets strictly from CacheStorage (never triggers network).
 * Returns null if the user has not preloaded the engine yet.
 */
export async function loadCachedTsIntelliSenseAssets(): Promise<TsIntelliSenseAssetBundle | null> {
  const [typescriptJs, libEs5Dts, libWebworkerDts] = await Promise.all([
    fetchTextWithCache(TS_INTELLISENSE_CACHE_NAME, TS_ASSET_URLS.typescriptJs, {
      cacheOnly: true,
    }),
    fetchTextWithCache(TS_INTELLISENSE_CACHE_NAME, TS_ASSET_URLS.libEs5Dts, {
      cacheOnly: true,
    }),
    fetchTextWithCache(
      TS_INTELLISENSE_CACHE_NAME,
      TS_ASSET_URLS.libWebworkerDts,
      { cacheOnly: true },
    ),
  ]);

  if (!typescriptJs || !libEs5Dts || !libWebworkerDts) {
    return null;
  }

  return { typescriptJs, libEs5Dts, libWebworkerDts };
}
