import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { extractWhatsNewMarkdown } from "../../../../../scripts/generateWhatsNew";
import { APP_VERSION } from "../../../../core/constants/app";
import { useEditorStore } from "../../../tabs/store";
import { registerTabMutationGuard } from "../../../tabs/slices/sessionHelpers";
import type { FileTab } from "../../../../core/types/file.types";
import {
  LAST_SEEN_VERSION_KEY,
  PENDING_WHATS_NEW_KEY,
  WHATS_NEW_TAB_NAME,
  flushPendingWhatsNew,
  openWhatsNewTab,
  syncWhatsNewOnLaunch,
} from "../whatsNewService";

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: overrides.id ?? "tab-1",
    name: overrides.name ?? "note.md",
    content: overrides.content ?? "hello",
    savedContent: overrides.savedContent ?? "hello",
    language: overrides.language ?? "markdown",
    isModified: false,
    encoding: "UTF-8",
    savedEncoding: "UTF-8",
    lineEnding: "LF",
    previewType: "markdown",
    cursorPos: { line: 1, col: 1, selectedChars: 0 },
    ...overrides,
  };
}

describe("extractWhatsNewMarkdown", () => {
  const sampleChangelog = `# Changelog

## [Unreleased]

## [1.4.0] - 2027-01-01

### Added
- **Split Editor:** Two panes side by side.

## [1.2.0] - 2026-11-25

### Added
- **LaTeX:** Preview equations.
`;

  it("extracts matching version section with exact header format", () => {
    const out = extractWhatsNewMarkdown(sampleChangelog, "1.4.0");
    expect(out).toBe(
      [
        "# What's new in version 1.4.0",
        "",
        "*Released: 2027-01-01*",
        "",
        "### Added",
        "- **Split Editor:** Two panes side by side.",
        "",
      ].join("\n"),
    );
  });

  it("extracts final section until EOF", () => {
    const out = extractWhatsNewMarkdown(sampleChangelog, "v1.2.0");
    expect(out).toContain("# What's new in version 1.2.0");
    expect(out).toContain("*Released: 2026-11-25*");
    expect(out).toContain("LaTeX");
  });

  it("returns fallback note when version section is missing", () => {
    const out = extractWhatsNewMarkdown(sampleChangelog, "9.9.9");
    expect(out).toContain("# What's new in version 9.9.9");
    expect(out).toContain("No release notes were found");
  });
});

describe("whatsNewService", () => {
  const mockContent = "# What's new in version 1.4.0\n\n### Added\n- Great feature\n";
  let cleanupGuard: (() => void) | null = null;

  beforeEach(() => {
    localStorage.clear();
    useEditorStore.setState({
      tabs: [
        makeTab({ id: "pinned-1", name: "pin.md", isPinned: true }),
        makeTab({ id: "tab-a", name: "a.md" }),
        makeTab({ id: "tab-b", name: "b.md" }),
      ],
      tabGroups: [],
      activeTabId: "tab-a",
      recentTabIds: ["tab-a"],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve(mockContent),
      }),
    );
  });

  afterEach(() => {
    cleanupGuard?.();
    cleanupGuard = null;
    vi.unstubAllGlobals();
  });

  it("opens WHATS_NEW.md locked (read-only) at first unpinned slot when asFirstTab is true", async () => {
    const opened = await openWhatsNewTab({ asFirstTab: true });
    expect(opened).toBe(true);

    const state = useEditorStore.getState();
    expect(state.tabs.map((t) => t.name)).toEqual([
      "pin.md",
      WHATS_NEW_TAB_NAME,
      "a.md",
      "b.md",
    ]);
    const whatsNew = state.tabs[1];
    expect(whatsNew.isLocked).toBe(true);
    expect(whatsNew.language).toBe("markdown");
    expect(whatsNew.content).toBe(mockContent);
    expect(state.activeTabId).toBe(whatsNew.id);
    expect(localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe(APP_VERSION);
    expect(localStorage.getItem(PENDING_WHATS_NEW_KEY)).toBeNull();
  });

  it("reuses existing WHATS_NEW.md tab instead of duplicating", async () => {
    await openWhatsNewTab();
    const countAfterFirst = useEditorStore.getState().tabs.length;

    await openWhatsNewTab({ asFirstTab: true });
    const state = useEditorStore.getState();
    expect(state.tabs.length).toBe(countAfterFirst);
    expect(state.tabs[1].name).toBe(WHATS_NEW_TAB_NAME);
  });

  it("does not open tab on fresh session and records current version", async () => {
    const opened = await syncWhatsNewOnLaunch({ isFreshSession: true });
    expect(opened).toBe(false);
    expect(
      useEditorStore.getState().tabs.some((t) => t.name === WHATS_NEW_TAB_NAME),
    ).toBe(false);
    expect(localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe(APP_VERSION);
    expect(localStorage.getItem(PENDING_WHATS_NEW_KEY)).toBeNull();
  });

  it("keeps pending flag when workspace is locked and opens once unlocked", async () => {
    localStorage.setItem(LAST_SEEN_VERSION_KEY, "1.2.0");
    cleanupGuard = registerTabMutationGuard(() => false);

    const firstAttempt = await syncWhatsNewOnLaunch({ isFreshSession: false });
    expect(firstAttempt).toBe(false);
    expect(localStorage.getItem(PENDING_WHATS_NEW_KEY)).toBe(APP_VERSION);
    expect(localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe("1.2.0");

    // Simulate unlocking vault
    cleanupGuard();
    cleanupGuard = null;

    const retry = await flushPendingWhatsNew();
    expect(retry).toBe(true);
    expect(localStorage.getItem(PENDING_WHATS_NEW_KEY)).toBeNull();
    expect(localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe(APP_VERSION);
    const created = useEditorStore
      .getState()
      .tabs.find((t) => t.name === WHATS_NEW_TAB_NAME);
    expect(created?.isLocked).toBe(true);
  });

  it("does nothing when already on current version without pending flag", async () => {
    localStorage.setItem(LAST_SEEN_VERSION_KEY, APP_VERSION);
    const opened = await syncWhatsNewOnLaunch({ isFreshSession: false });
    expect(opened).toBe(false);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
