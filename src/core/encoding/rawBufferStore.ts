/**
 * Out-of-band runtime storage for original file bytes keyed by tab ID.
 * Keeping raw binary buffers out of `FileTab` prevents IndexedDB bloat and
 * catastrophic JSON serialization expansion (`{"0": 72, ...}`) in Cloud Sync.
 */
const rawBuffers = new Map<string, Uint8Array>();

export function setRawBuffer(tabId: string, bytes: Uint8Array): void {
  rawBuffers.set(tabId, bytes);
}

export function getRawBuffer(tabId: string): Uint8Array | undefined {
  return rawBuffers.get(tabId);
}

export function hasRawBuffer(tabId: string): boolean {
  return rawBuffers.has(tabId);
}

export function deleteRawBuffer(tabId: string): void {
  rawBuffers.delete(tabId);
}

export function retainRawBuffers(activeTabIds: Iterable<string>): void {
  const keep = new Set(activeTabIds);
  for (const key of rawBuffers.keys()) {
    if (!keep.has(key)) {
      rawBuffers.delete(key);
    }
  }
}

export function clearRawBuffers(): void {
  rawBuffers.clear();
}

/**
 * Removes any legacy `rawBuffer` property (e.g. old IndexedDB entries or cloud
 * backups where `Uint8Array` was serialized as `{"0": 72, ...}`) from a tab.
 */
export function stripLegacyRawBuffer<T extends object>(tab: T): T {
  if (!("rawBuffer" in tab)) {
    return tab;
  }
  const clone = { ...(tab as Record<string, unknown>) };
  delete clone.rawBuffer;
  return clone as T;
}
