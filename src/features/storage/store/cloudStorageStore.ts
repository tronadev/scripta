import { create } from "zustand";
import { cloudProviderRegistry } from "../registry/cloudProviderRegistry";
import { registerBuiltinCloudProviders } from "../registry/registerBuiltinProviders";
import type {
  CloudStorageAdapter,
  ProviderConnectionSummary,
  StorageProviderId,
} from "../types/storage.types";

registerBuiltinCloudProviders();

interface CloudStorageState {
  providers: Record<string, ProviderConnectionSummary>;
  isInitialized: boolean;
  lastInitError: string | null;

  initCloudStatus: () => Promise<void>;
  refreshProviderStatus: (providerId: StorageProviderId) => Promise<void>;
  getAdapter: (providerId: StorageProviderId) => CloudStorageAdapter | undefined;
  disconnectProvider: (providerId: StorageProviderId) => Promise<void>;
  clearInitError: () => void;
}

const DEFAULT_OAUTH_CALLBACK_PARAMS = [
  "code",
  "state",
  "error",
  "error_description",
  "scope",
] as const;

let isProcessingOAuthCallback = false;

function stripQueryParamsFromCurrentUrl(paramsToRemove: readonly string[]): string {
  const url = new URL(window.location.href);
  for (const key of paramsToRemove) {
    url.searchParams.delete(key);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export const useCloudStorageStore = create<CloudStorageState>((set) => ({
  providers: {},
  isInitialized: false,
  lastInitError: null,

  initCloudStatus: async () => {
    let callbackError: string | null = null;

    // 1. Dispatch OAuth callback generically through registered providers
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const handler = cloudProviderRegistry.findOAuthCallbackHandler(urlParams);
      if (handler?.handleOAuthCallback && !isProcessingOAuthCallback) {
        isProcessingOAuthCallback = true;
        const paramsToRemove =
          handler.oauthCallbackParams ?? DEFAULT_OAUTH_CALLBACK_PARAMS;
        const cleanUrl = stripQueryParamsFromCurrentUrl(paramsToRemove);
        window.history.replaceState({}, document.title, cleanUrl);

        try {
          await handler.handleOAuthCallback(urlParams);
        } catch (err) {
          console.warn(`${handler.name} OAuth callback error:`, err);
          callbackError = err instanceof Error ? err.message : String(err);
        } finally {
          isProcessingOAuthCallback = false;
        }
      }
    }

    // 2. Refresh connection status for every registered provider in parallel
    const entries = await Promise.all(
      cloudProviderRegistry.getAll().map(async (descriptor) => {
        try {
          const summary = await descriptor.getConnectionSummary();
          return [descriptor.id, summary, null] as const;
        } catch (err) {
          return [
            descriptor.id,
            { connected: false } as ProviderConnectionSummary,
            err instanceof Error ? err.message : String(err),
          ] as const;
        }
      }),
    );

    const nextProviders: Record<string, ProviderConnectionSummary> = {};
    for (const [id, summary, error] of entries) {
      nextProviders[id] = summary;
      if (error && !callbackError) {
        callbackError = error;
      }
    }

    set({
      providers: nextProviders,
      isInitialized: true,
      ...(callbackError ? { lastInitError: callbackError } : {}),
    });
  },

  refreshProviderStatus: async (providerId: StorageProviderId) => {
    const descriptor = cloudProviderRegistry.get(providerId);
    if (!descriptor) return;
    try {
      const summary = await descriptor.getConnectionSummary();
      set((state) => ({
        providers: { ...state.providers, [providerId]: summary },
      }));
    } catch (err) {
      set((state) => ({
        providers: { ...state.providers, [providerId]: { connected: false } },
        lastInitError: err instanceof Error ? err.message : String(err),
      }));
    }
  },

  getAdapter: (providerId: StorageProviderId) => {
    return cloudProviderRegistry.get(providerId)?.adapter;
  },

  disconnectProvider: async (providerId: StorageProviderId) => {
    const descriptor = cloudProviderRegistry.get(providerId);
    if (!descriptor) return;
    await descriptor.adapter.disconnect();
    set((state) => ({
      providers: {
        ...state.providers,
        [providerId]: { connected: false },
      },
    }));
  },

  clearInitError: () => set({ lastInitError: null }),
}));
