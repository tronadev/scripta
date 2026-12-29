import { describe, it, expect, beforeEach } from "vitest";
import {
  readWorkspaceIdFromUrl,
  syncWorkspaceIdToUrl,
  clearWorkspaceIdFromUrl,
  syncWorkspaceDocumentTitle,
  resetCapturedDocumentTitle,
} from "../workspaceUrl";

describe("workspaceUrl", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    document.title = "Custom Initial Title";
    resetCapturedDocumentTitle();
  });

  it("reads ws query param and ignores empty values", () => {
    expect(readWorkspaceIdFromUrl()).toBeNull();

    window.history.replaceState({}, "", "/?ws=ws-alpha");
    expect(readWorkspaceIdFromUrl()).toBe("ws-alpha");

    window.history.replaceState({}, "", "/?ws=%20%20");
    expect(readWorkspaceIdFromUrl()).toBeNull();
  });

  it("pushes and replaces ws query param while preserving other params and hash", () => {
    window.history.replaceState({}, "", "/editor?foo=bar#top");

    syncWorkspaceIdToUrl("ws-1", "replace");
    expect(window.location.pathname).toBe("/editor");
    expect(window.location.search).toBe("?foo=bar&ws=ws-1");
    expect(window.location.hash).toBe("#top");

    const lenBefore = window.history.length;
    syncWorkspaceIdToUrl("ws-1", "push");
    expect(window.history.length).toBe(lenBefore);

    syncWorkspaceIdToUrl("ws-2", "push");
    expect(window.location.search).toBe("?foo=bar&ws=ws-2");
    expect(window.location.hash).toBe("#top");
    expect(window.history.length).toBe(lenBefore + 1);
  });

  it("does not mutate history when mode is none", () => {
    window.history.replaceState({}, "", "/?ws=ws-1");
    syncWorkspaceIdToUrl("ws-2", "none");
    expect(window.location.search).toBe("?ws=ws-1");
  });

  it("clears ws query param and preserves other params and hash", () => {
    window.history.replaceState({}, "", "/editor?foo=bar&ws=ws-1#top");
    clearWorkspaceIdFromUrl();
    expect(window.location.pathname).toBe("/editor");
    expect(window.location.search).toBe("?foo=bar");
    expect(window.location.hash).toBe("#top");
  });

  it("syncs document title and restores the captured original title", () => {
    syncWorkspaceDocumentTitle("Work Notes");
    expect(document.title).toBe("Scripta - Work Notes");

    syncWorkspaceDocumentTitle("   ");
    expect(document.title).toBe("Custom Initial Title");

    syncWorkspaceDocumentTitle(null);
    expect(document.title).toBe("Custom Initial Title");
  });
});
