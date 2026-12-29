import {
  ensureBuiltinResourcesRegistered,
  type ResourceCacheSummary,
  type ResourceGroupId,
  type ResourceGroupStats,
  type ResourceProgress,
  type StorageQuotaSummary,
} from "../../../core/resources";

export type {
  ResourceCacheSummary,
  ResourceGroupId,
  ResourceGroupStats,
  ResourceProgress,
  StorageQuotaSummary,
};

export async function getStorageQuotaSummary(): Promise<StorageQuotaSummary> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== "function"
  ) {
    return { usage: null, quota: null };
  }
  try {
    const estimate = await navigator.storage.estimate();
    return {
      usage: typeof estimate.usage === "number" ? estimate.usage : null,
      quota: typeof estimate.quota === "number" ? estimate.quota : null,
    };
  } catch {
    return { usage: null, quota: null };
  }
}

export async function inspectResourceStorageSummary(): Promise<ResourceCacheSummary> {
  return ensureBuiltinResourcesRegistered().inspectSummary();
}

export async function inspectResourceCaches(): Promise<ResourceGroupStats[]> {
  return ensureBuiltinResourcesRegistered().inspectAll();
}

export async function clearResourceGroup(
  groupId: ResourceGroupId,
): Promise<number> {
  return ensureBuiltinResourcesRegistered().clear(groupId);
}

export async function clearAllOptionalResources(): Promise<number> {
  return ensureBuiltinResourcesRegistered().clearAll();
}

export async function preloadResourceGroup(
  groupId: ResourceGroupId,
  onProgress?: (progress: ResourceProgress) => void,
): Promise<void> {
  return ensureBuiltinResourcesRegistered().preload(groupId, onProgress);
}

/** @deprecated Use `preloadResourceGroup("pyodide")` instead. */
export async function preloadPyodideResource(): Promise<void> {
  return preloadResourceGroup("pyodide");
}
