import { useSyncExternalStore } from "react";

export const MOBILE_MEDIA_QUERY = "(max-width: 767px)";
export const TOUCH_INPUT_MEDIA_QUERY = "(hover: none) and (pointer: coarse)";

function createMediaQueryStore(query: string, fallback: () => boolean) {
  const getSnapshot = (): boolean => {
    if (typeof window === "undefined") return false;
    if (typeof window.matchMedia === "function") {
      return window.matchMedia(query).matches;
    }
    return fallback();
  };

  const subscribe = (onStoreChange: () => void): (() => void) => {
    if (typeof window === "undefined") return () => {};

    if (typeof window.matchMedia === "function") {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onStoreChange);
      return () => mql.removeEventListener("change", onStoreChange);
    }

    window.addEventListener("resize", onStoreChange);
    return () => window.removeEventListener("resize", onStoreChange);
  };

  return { getSnapshot, subscribe };
}

const mobileStore = createMediaQueryStore(MOBILE_MEDIA_QUERY, () =>
  typeof window !== "undefined" ? window.innerWidth < 768 : false,
);

const touchStore = createMediaQueryStore(TOUCH_INPUT_MEDIA_QUERY, () => false);

const getServerSnapshot = (): boolean => false;

/**
 * Returns true when viewport width is `< 768px`.
 * Uses `useSyncExternalStore` + `matchMedia` so re-renders only occur when crossing the breakpoint.
 */
export function useIsMobileViewport(): boolean {
  return useSyncExternalStore(
    mobileStore.subscribe,
    mobileStore.getSnapshot,
    getServerSnapshot,
  );
}

/**
 * Returns true when the primary input device is coarse touch (`hover: none` and `pointer: coarse`).
 */
export function useIsTouchInput(): boolean {
  return useSyncExternalStore(
    touchStore.subscribe,
    touchStore.getSnapshot,
    getServerSnapshot,
  );
}
