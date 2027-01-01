import { useState, useEffect, useCallback } from "react";

export interface UseInsertCatalogResult<TCatalog> {
  catalog: TCatalog | null;
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

/**
 * Shared async loader hook for on-demand insert picker catalogs
 * (Special Characters, Emoticons). Handles cancellation and retry cleanly.
 */
export function useInsertCatalog<TCatalog>(
  loader: () => Promise<TCatalog>,
  enabled: boolean,
): UseInsertCatalogResult<TCatalog> {
  const [catalog, setCatalog] = useState<TCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const isLoading = enabled && catalog === null && error === null;

  useEffect(() => {
    if (!enabled || catalog !== null || error !== null) return;
    let active = true;

    loader()
      .then((loaded) => {
        if (!active) return;
        setCatalog(loaded);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load catalog data.",
        );
      });

    return () => {
      active = false;
    };
  }, [enabled, catalog, error, loader, retryToken]);

  const retry = useCallback(() => {
    setError(null);
    setRetryToken((token) => token + 1);
  }, []);

  return { catalog, isLoading, error, retry };
}
