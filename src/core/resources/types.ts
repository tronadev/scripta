export type KnownResourceGroupId =
  | "pyodide"
  | "ts-intellisense"
  | "mermaid"
  | "latex"
  | "codemirror-langs";

/** Extensible resource group identifier (supports plugins without modifying core). */
export type ResourceGroupId = KnownResourceGroupId | (string & {});

export interface ResourceProgress {
  loadedFiles: number;
  totalFiles: number;
  currentFile?: string;
  bytesLoaded?: number;
}

export interface OptionalResourceDescriptor {
  id: ResourceGroupId;
  name: string;
  description: string;
  cacheName?: string;
  estimatedSizeLabel?: string;
  matches: (cacheName: string, url: string) => boolean;
  preload?: (onProgress?: (progress: ResourceProgress) => void) => Promise<void>;
  onAfterClear?: () => void | Promise<void>;
}

export interface ResourceGroupStats {
  id: ResourceGroupId;
  name: string;
  description: string;
  status: "cached" | "not-cached";
  entryCount: number;
  estimatedBytes: number;
  hasOpaqueEntries: boolean;
  canPreload: boolean;
  estimatedSizeLabel?: string;
}

export interface StorageQuotaSummary {
  usage: number | null;
  quota: number | null;
}

export interface ResourceCacheSummary {
  groups: ResourceGroupStats[];
  untrackedCacheBytes: number;
  hasUntrackedOpaque: boolean;
}

export type ResourceRegistryEventType =
  | "preloaded"
  | "cleared"
  | "cleared-all";

export interface ResourceRegistryEvent {
  type: ResourceRegistryEventType;
  id?: ResourceGroupId;
}

export type ResourceRegistryListener = (event: ResourceRegistryEvent) => void;
