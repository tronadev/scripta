import { useSyncExternalStore } from "react";

const subscribeSystemTheme = (callback: () => void): (() => void) => {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
};

const getSystemPrefersDark = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : true;

/**
 * Reactively tracks the OS prefers-color-scheme media query.
 */
export function useSystemPrefersDark(): boolean {
  return useSyncExternalStore(
    subscribeSystemTheme,
    getSystemPrefersDark,
    () => true,
  );
}
