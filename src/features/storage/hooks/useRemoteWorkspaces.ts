import { useCallback, useEffect, useRef, useState } from "react";
import {
  workspaceSyncService,
  type SyncedWorkspaceFileInfo,
} from "../services/workspaceSyncService";
import type {
  CloudStorageAdapter,
  StorageProviderId,
} from "../types/storage.types";

export type RemoteListStatus = "idle" | "loading" | "ready" | "error";

export interface RemoteProviderListEntry {
  status: RemoteListStatus;
  files: SyncedWorkspaceFileInfo[];
  error: string | null;
  isRefreshing: boolean;
}

export interface RefreshRemoteResult {
  ok: boolean;
  error?: string;
  hadCachedFiles: boolean;
  aborted?: boolean;
}

const EMPTY_ENTRY: RemoteProviderListEntry = {
  status: "idle",
  files: [],
  error: null,
  isRefreshing: false,
};

function isAbortError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === "AbortError") {
    return true;
  }
  return err instanceof Error && err.name === "AbortError";
}

interface UseRemoteWorkspacesOptions {
  isOpen: boolean;
  providerId: StorageProviderId;
  adapter: CloudStorageAdapter;
  isConnected: boolean;
  shouldFetch: boolean;
}

export function useRemoteWorkspaces({
  isOpen,
  providerId,
  adapter,
  isConnected,
  shouldFetch,
}: UseRemoteWorkspacesOptions) {
  const [entries, setEntries] = useState<
    Record<StorageProviderId, RemoteProviderListEntry>
  >({});

  const entriesRef = useRef(entries);
  const abortControllersRef = useRef<Map<StorageProviderId, AbortController>>(
    new Map(),
  );
  const requestSeqRef = useRef<Map<StorageProviderId, number>>(new Map());

  useEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  const abortProviderRequest = useCallback((targetProviderId: StorageProviderId) => {
    const controller = abortControllersRef.current.get(targetProviderId);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(targetProviderId);
    }
    requestSeqRef.current.set(
      targetProviderId,
      (requestSeqRef.current.get(targetProviderId) ?? 0) + 1,
    );
  }, []);

  useEffect(() => {
    const controllers = abortControllersRef.current;
    const sequences = requestSeqRef.current;
    return () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
      sequences.clear();
    };
  }, []);

  const fetchProviderList = useCallback(
    async (
      targetProviderId: StorageProviderId,
      targetAdapter: CloudStorageAdapter,
    ): Promise<RefreshRemoteResult> => {
      abortProviderRequest(targetProviderId);

      const seq = (requestSeqRef.current.get(targetProviderId) ?? 0) + 1;
      requestSeqRef.current.set(targetProviderId, seq);

      const controller = new AbortController();
      abortControllersRef.current.set(targetProviderId, controller);

      const prevEntry = entriesRef.current[targetProviderId];
      const hadCachedFiles = prevEntry?.status === "ready";

      setEntries((prev) => {
        const current = prev[targetProviderId];
        const nextEntry: RemoteProviderListEntry =
          current?.status === "ready"
            ? { ...current, error: null, isRefreshing: true }
            : {
                status: "loading",
                files: [],
                error: null,
                isRefreshing: false,
              };
        return {
          ...prev,
          [targetProviderId]: nextEntry,
        };
      });

      try {
        const files = await workspaceSyncService.listRemoteWorkspaces(
          targetAdapter,
          controller.signal,
        );

        if (
          controller.signal.aborted ||
          requestSeqRef.current.get(targetProviderId) !== seq
        ) {
          return { ok: false, hadCachedFiles, aborted: true };
        }

        if (abortControllersRef.current.get(targetProviderId) === controller) {
          abortControllersRef.current.delete(targetProviderId);
        }

        setEntries((prev) => ({
          ...prev,
          [targetProviderId]: {
            status: "ready",
            files,
            error: null,
            isRefreshing: false,
          },
        }));

        return { ok: true, hadCachedFiles };
      } catch (err: unknown) {
        if (
          controller.signal.aborted ||
          requestSeqRef.current.get(targetProviderId) !== seq ||
          isAbortError(err)
        ) {
          return { ok: false, hadCachedFiles, aborted: true };
        }

        if (abortControllersRef.current.get(targetProviderId) === controller) {
          abortControllersRef.current.delete(targetProviderId);
        }

        const errorMsg =
          err instanceof Error
            ? err.message
            : "Failed to list remote workspaces.";

        setEntries((prev) => {
          const current = prev[targetProviderId];
          const nextEntry: RemoteProviderListEntry =
            current?.status === "ready"
              ? { ...current, error: errorMsg, isRefreshing: false }
              : {
                  status: "error",
                  files: [],
                  error: errorMsg,
                  isRefreshing: false,
                };
          return {
            ...prev,
            [targetProviderId]: nextEntry,
          };
        });

        return { ok: false, error: errorMsg, hadCachedFiles };
      }
    },
    [abortProviderRequest],
  );

  // Lazy-by-provider auto-fetch: only fetch when modal is open, provider is
  // connected, active tab needs remote metadata, and provider has no cache yet.
  useEffect(() => {
    if (!isOpen || !isConnected || !shouldFetch) return;
    const entry = entriesRef.current[providerId];
    if (entry && entry.status !== "idle") return;
    void fetchProviderList(providerId, adapter);
  }, [isOpen, isConnected, shouldFetch, providerId, adapter, fetchProviderList]);

  const refresh = useCallback(async (): Promise<RefreshRemoteResult> => {
    if (!isConnected) {
      return { ok: false, hadCachedFiles: false };
    }
    return fetchProviderList(providerId, adapter);
  }, [isConnected, providerId, adapter, fetchProviderList]);

  const removeFile = useCallback(
    (targetProviderId: StorageProviderId, filePath: string) => {
      setEntries((prev) => {
        const current = prev[targetProviderId];
        if (!current) return prev;
        return {
          ...prev,
          [targetProviderId]: {
            ...current,
            files: current.files.filter((f) => f.path !== filePath),
          },
        };
      });
    },
    [],
  );

  const invalidateProvider = useCallback(
    (targetProviderId: StorageProviderId) => {
      abortProviderRequest(targetProviderId);
      setEntries((prev) => {
        if (!(targetProviderId in prev)) return prev;
        const next = { ...prev };
        delete next[targetProviderId];
        return next;
      });
    },
    [abortProviderRequest],
  );

  const currentEntry = isConnected
    ? (entries[providerId] ?? EMPTY_ENTRY)
    : EMPTY_ENTRY;

  return {
    status: currentEntry.status,
    files: currentEntry.files,
    error: currentEntry.error,
    isRefreshing: currentEntry.isRefreshing,
    refresh,
    removeFile,
    invalidateProvider,
  };
}
