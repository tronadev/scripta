/**
 * Lightweight feature-detection and memoized lazy loader for
 * `workspaceFolderService` (which statically pulls `fflate` for ZIP I/O).
 */
export function isFSASupported(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

let servicePromise: Promise<
  typeof import("../services/workspaceFolderService")
> | null = null;

export function loadWorkspaceFolderService(): Promise<
  typeof import("../services/workspaceFolderService")
> {
  if (!servicePromise) {
    servicePromise = import("../services/workspaceFolderService");
  }
  return servicePromise;
}
