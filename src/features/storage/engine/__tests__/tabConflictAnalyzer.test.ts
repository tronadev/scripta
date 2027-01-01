import { describe, it, expect } from "vitest";
import type { FileTab, TabGroup } from "../../../../core/types/file.types";
import {
  analyzeWorkspaceConflicts,
  buildMergedWorkspaceContent,
  buildUniqueCloneName,
  computeTabSyncHash,
  computeTabSyncHashes,
} from "../tabConflictAnalyzer";

function makeTab(id: string, name: string, content = "same", extra: Partial<FileTab> = {}): FileTab {
  return {
    id,
    name,
    content,
    savedContent: content,
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    ...extra,
  };
}

describe("tabConflictAnalyzer", () => {
  it("ignores ephemeral cursor/dirty fields when computing tab sync hash", async () => {
    const t1 = makeTab("a", "note.md", "hello", {
      isModified: false,
      cursorPos: { line: 1, col: 1, selectedChars: 0 },
    });
    const t2 = makeTab("a", "note.md", "hello", {
      isModified: true,
      savedContent: "different",
      cursorPos: { line: 5, col: 9, selectedChars: 2 },
    });
    expect(await computeTabSyncHash(t1)).toBe(await computeTabSyncHash(t2));
  });

  it("classifies all 10 states accurately in 3-way mode", async () => {
    const baseTabs = [
      makeTab("unchanged", "unchanged.md", "base"),
      makeTab("local-mod", "local-mod.md", "base"),
      makeTab("remote-mod", "remote-mod.md", "base"),
      makeTab("both-mod", "both-mod.md", "base"),
      makeTab("local-del", "local-del.md", "base"),
      makeTab("remote-del", "remote-del.md", "base"),
      makeTab("lm-rd", "lm-rd.md", "base"),
      makeTab("rm-ld", "rm-ld.md", "base"),
    ];
    const baseHashes = await computeTabSyncHashes(baseTabs);

    const localTabs = [
      makeTab("unchanged", "unchanged.md", "base"),
      makeTab("local-mod", "local-mod.md", "local-edit"),
      makeTab("remote-mod", "remote-mod.md", "base"),
      makeTab("both-mod", "both-mod.md", "local-edit"),
      makeTab("remote-del", "remote-del.md", "base"),
      makeTab("lm-rd", "lm-rd.md", "local-edit"),
      makeTab("local-add", "local-add.md", "new-local"),
    ];

    const remoteTabs = [
      makeTab("unchanged", "unchanged.md", "base"),
      makeTab("local-mod", "local-mod.md", "base"),
      makeTab("remote-mod", "remote-mod.md", "remote-edit"),
      makeTab("both-mod", "both-mod.md", "remote-edit"),
      makeTab("local-del", "local-del.md", "base"),
      makeTab("rm-ld", "rm-ld.md", "remote-edit"),
      makeTab("remote-add", "remote-add.md", "new-remote"),
    ];

    const analysis = await analyzeWorkspaceConflicts(
      localTabs,
      remoteTabs,
      baseHashes,
    );
    expect(analysis.mode).toBe("3-way");
    const byId = new Map(analysis.items.map((i) => [i.tabId, i]));

    expect(byId.get("unchanged")?.kind).toBe("unchanged");
    expect(byId.get("local-mod")).toMatchObject({
      kind: "local-modified",
      isConflict: false,
      defaultResolution: "keep-local",
    });
    expect(byId.get("remote-mod")).toMatchObject({
      kind: "remote-modified",
      isConflict: false,
      defaultResolution: "keep-remote",
    });
    expect(byId.get("both-mod")).toMatchObject({
      kind: "both-modified",
      isConflict: true,
    });
    expect(byId.get("local-add")).toMatchObject({
      kind: "local-added",
      isConflict: false,
      defaultResolution: "keep-local",
    });
    expect(byId.get("remote-add")).toMatchObject({
      kind: "remote-added",
      isConflict: false,
      defaultResolution: "keep-remote",
    });
    expect(byId.get("local-del")).toMatchObject({
      kind: "local-deleted",
      isConflict: false,
      defaultResolution: "delete",
    });
    expect(byId.get("remote-del")).toMatchObject({
      kind: "remote-deleted",
      isConflict: false,
      defaultResolution: "delete",
    });
    expect(byId.get("lm-rd")).toMatchObject({
      kind: "local-modified-remote-deleted",
      isConflict: true,
    });
    expect(byId.get("rm-ld")).toMatchObject({
      kind: "remote-modified-local-deleted",
      isConflict: true,
    });

    expect(analysis.conflictCount).toBe(3);
    expect(analysis.autoMergeCount).toBe(6);
    expect(analysis.unchangedCount).toBe(1);
  });

  it("falls back to 2-way mode and reports metadata diffs when text matches", async () => {
    const localTabs = [
      makeTab("same-text", "old.md", "body", { isPinned: true, bookmarks: [2] }),
      makeTab("only-local", "l.md", "l"),
    ];
    const remoteTabs = [
      makeTab("same-text", "new.md", "body", { isPinned: false, bookmarks: [5] }),
      makeTab("only-remote", "r.md", "r"),
    ];

    const analysis = await analyzeWorkspaceConflicts(localTabs, remoteTabs);
    expect(analysis.mode).toBe("2-way");
    const byId = new Map(analysis.items.map((i) => [i.tabId, i]));

    expect(byId.get("same-text")).toMatchObject({
      kind: "both-modified",
      isConflict: true,
      contentDiffers: false,
      metadataDiff: {
        renamed: { local: "old.md", remote: "new.md" },
        pinned: { local: true, remote: false },
        bookmarksChanged: true,
      },
    });
    expect(byId.get("only-local")?.kind).toBe("local-only");
    expect(byId.get("only-remote")?.kind).toBe("remote-only");
  });

  it("generates collision-free clone names including dotfiles and no-extension files", () => {
    const existing = new Set(["notes.md", "notes (cloud).md", ".gitignore", "readme"]);
    expect(buildUniqueCloneName("notes.md", existing)).toBe("notes (cloud 2).md");
    expect(buildUniqueCloneName(".gitignore", existing)).toBe(".gitignore (cloud)");
    expect(buildUniqueCloneName("README", existing)).toBe("README (cloud)");
  });

  it("merges tabs, clones remote, reconciles tabGroups, and falls back activeTabId", async () => {
    const localGroups: TabGroup[] = [
      { id: "g-local", name: "Local", color: "emerald" },
    ];
    const remoteGroups: TabGroup[] = [
      { id: "g-remote", name: "Remote", color: "blue" },
    ];
    const localTabs = [
      makeTab("t1", "notes.md", "local-v", { groupId: "g-local" }),
      makeTab("t2", "drop.md", "drop-me"),
    ];
    const remoteTabs = [
      makeTab("t1", "notes.md", "remote-v", { groupId: "g-remote" }),
      makeTab("t3", "orphan.md", "orphan-content", { groupId: "g-missing" }),
    ];

    const analysis = await analyzeWorkspaceConflicts(localTabs, remoteTabs);
    const merged = buildMergedWorkspaceContent({
      analysis,
      resolutions: {
        t1: "clone-remote",
        t2: "delete",
        t3: "keep-remote",
      },
      localDescription: "desc",
      localTabGroups: localGroups,
      remoteTabGroups: remoteGroups,
      localActiveTabId: "t2",
      remoteActiveTabId: "t3",
    });

    expect(merged.tabs.map((t) => t.name)).toEqual([
      "notes.md",
      "notes (cloud).md",
      "orphan.md",
    ]);
    expect(merged.tabs[1].id).not.toBe("t1");
    expect(merged.tabs[1].groupId).toBe("g-remote");
    expect(merged.tabs[2].groupId).toBeUndefined();
    expect(merged.tabGroups?.map((g) => g.id)).toEqual(["g-local", "g-remote"]);
    expect(merged.activeTabId).toBe("t3");
  });
});
