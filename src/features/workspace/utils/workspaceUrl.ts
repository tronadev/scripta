import { APP_NAME } from "../../../core/constants/app";

export const WORKSPACE_URL_PARAM = "ws";

export type WorkspaceUrlHistoryMode = "push" | "replace" | "none";

const FALLBACK_DOCUMENT_TITLE = `${APP_NAME} - Text Editor & Live Viewer`;
let initialDocumentTitle: string | null = null;

function captureInitialDocumentTitle(): string {
  if (typeof document === "undefined") return FALLBACK_DOCUMENT_TITLE;
  if (initialDocumentTitle === null) {
    initialDocumentTitle = document.title || FALLBACK_DOCUMENT_TITLE;
  }
  return initialDocumentTitle;
}

/**
 * Reset the cached initial document title (for tests).
 */
export function resetCapturedDocumentTitle(): void {
  initialDocumentTitle = null;
}

/**
 * Read the active workspace ID from the current browser URL query string (`?ws=`).
 */
export function readWorkspaceIdFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const trimmed = new URLSearchParams(window.location.search)
    .get(WORKSPACE_URL_PARAM)
    ?.trim();
  return trimmed || null;
}

/**
 * Synchronize the active workspace ID into `?ws=` while preserving other query
 * parameters and hash fragments. No-op when mode is "none" or ID already matches.
 */
export function syncWorkspaceIdToUrl(
  workspaceId: string,
  mode: WorkspaceUrlHistoryMode = "push",
): void {
  if (mode === "none" || typeof window === "undefined" || !workspaceId) {
    return;
  }

  const url = new URL(window.location.href);
  if (url.searchParams.get(WORKSPACE_URL_PARAM) === workspaceId) {
    return;
  }

  url.searchParams.set(WORKSPACE_URL_PARAM, workspaceId);
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;

  if (mode === "push") {
    window.history.pushState({ workspaceId }, "", nextUrl);
  } else {
    window.history.replaceState({ workspaceId }, "", nextUrl);
  }
}

/**
 * Remove `?ws=` from the current browser URL via replaceState.
 */
export function clearWorkspaceIdFromUrl(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has(WORKSPACE_URL_PARAM)) return;
  url.searchParams.delete(WORKSPACE_URL_PARAM);
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, "", nextUrl);
}

/**
 * Update the browser tab title to "Scripta - <workspaceName>" or restore the
 * original document title captured from index.html.
 */
export function syncWorkspaceDocumentTitle(
  workspaceName?: string | null,
): void {
  if (typeof document === "undefined") return;
  const defaultTitle = captureInitialDocumentTitle();
  const trimmed = workspaceName?.trim();
  document.title = trimmed ? `${APP_NAME} - ${trimmed}` : defaultTitle;
}
