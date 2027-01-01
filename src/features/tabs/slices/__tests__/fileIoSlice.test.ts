import { describe, it, expect, vi, beforeEach } from "vitest";
import type { FileTab, RecentFileEntry } from "../../../../core/types/file.types";

const fsApiMocks = vi.hoisted(() => ({
  openLocalFile: vi.fn(),
  saveExistingFile: vi.fn(),
  saveFileAs: vi.fn(),
}));

const recentMocks = vi.hoisted(() => ({
  addRecentFile: vi.fn().mockResolvedValue([]),
  reopenLastClosedFile: vi.fn(),
  openRecentFile: vi.fn(),
  clearRecentFiles: vi.fn().mockResolvedValue(undefined),
}));

const dialogMocks = vi.hoisted(() => ({
  alert: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../../file-system/data/fileSystemApi", () => fsApiMocks);
vi.mock("../../../file-system/services/recentFilesService", () => ({
  RecentFilesService: recentMocks,
}));
vi.mock("../../../../shared/dialog/dialogStore", () => ({
  dialog: dialogMocks,
}));

import { useEditorStore } from "../../store";

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "tab-1",
    name: "notes.md",
    content: "# Hello",
    savedContent: "# Hello",
    language: "markdown",
    isModified: false,
    encoding: "UTF-8",
    lineEnding: "LF",
    ...overrides,
  };
}

describe("fileIoSlice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useEditorStore.setState({
      tabs: [makeTab()],
      activeTabId: "tab-1",
      recentTabIds: ["tab-1"],
      recentFiles: [],
      closedFilesStack: [],
      flushCurrentTabContent: undefined,
    });
  });

  it("opens a new file, records recent handle, and focuses duplicate instead of duplicating tab", async () => {
    const fakeHandle = { kind: "file", name: "app.ts" } as FileSystemFileHandle;
    const opened = makeTab({
      id: "tab-2",
      name: "app.ts",
      content: "const a = 1;",
      language: "typescript",
      fileHandle: fakeHandle,
    });
    fsApiMocks.openLocalFile.mockResolvedValueOnce(opened);
    recentMocks.addRecentFile.mockResolvedValueOnce([
      { name: "app.ts", handle: fakeHandle, lastOpenedAt: 100 },
    ]);

    await useEditorStore.getState().openFileAction();
    expect(useEditorStore.getState().tabs).toHaveLength(2);
    expect(useEditorStore.getState().activeTabId).toBe("tab-2");
    expect(useEditorStore.getState().recentFiles).toHaveLength(1);

    // Re-opening same name & content activates existing tab without adding duplicate
    fsApiMocks.openLocalFile.mockResolvedValueOnce(
      makeTab({ id: "tab-3", name: "app.ts", content: "const a = 1;" }),
    );
    await useEditorStore.getState().openFileAction();
    expect(useEditorStore.getState().tabs).toHaveLength(2);
    expect(useEditorStore.getState().activeTabId).toBe("tab-2");
  });

  it("opens dropped files array and detects language/content", async () => {
    const textBytes = new TextEncoder().encode("console.log('hi');");
    const file = {
      name: "drop.js",
      type: "text/javascript",
      lastModified: 1700000000000,
      arrayBuffer: async () => textBytes.buffer.slice(0),
      text: async () => "console.log('hi');",
    } as unknown as File;

    await useEditorStore.getState().openDroppedFiles([{ file }]);
    const { tabs, activeTabId } = useEditorStore.getState();
    expect(tabs).toHaveLength(2);
    const dropped = tabs.find((t) => t.id === activeTabId);
    expect(dropped?.name).toBe("drop.js");
    expect(dropped?.language).toBe("javascript");
    expect(dropped?.content).toBe("console.log('hi');");
  });

  it("appends dropped files to active tab using callback or store update", async () => {
    const textBytes = new TextEncoder().encode("extra line");
    const file = {
      name: "more.txt",
      type: "text/plain",
      lastModified: 1,
      arrayBuffer: async () => textBytes.buffer.slice(0),
      text: async () => "extra line",
    } as unknown as File;

    const cb = vi.fn();
    await useEditorStore.getState().appendDroppedFilesToActiveTab([{ file }], cb);
    expect(cb).toHaveBeenCalledWith("extra line");

    await useEditorStore.getState().appendDroppedFilesToActiveTab([{ file }]);
    const active = useEditorStore.getState().tabs[0];
    expect(active.content).toContain("# Hello\n\nextra line");
    expect(active.isModified).toBe(true);
  });

  it("flushes editor content before saving and updates tab via saveCurrentTab / saveCurrentTabAs", async () => {
    const flush = vi.fn();
    const fakeHandle = { kind: "file", name: "notes.md" } as FileSystemFileHandle;
    useEditorStore.setState({ flushCurrentTabContent: flush });

    fsApiMocks.saveExistingFile.mockResolvedValueOnce(
      makeTab({ isModified: false, fileHandle: fakeHandle }),
    );
    await useEditorStore.getState().saveCurrentTab();
    expect(flush).toHaveBeenCalledTimes(1);
    expect(fsApiMocks.saveExistingFile).toHaveBeenCalledTimes(1);
    expect(recentMocks.addRecentFile).toHaveBeenCalledWith(fakeHandle, "notes.md");

    fsApiMocks.saveFileAs.mockResolvedValueOnce(
      makeTab({ name: "renamed.md", isModified: false }),
    );
    await useEditorStore.getState().saveCurrentTabAs();
    expect(flush).toHaveBeenCalledTimes(2);
    expect(useEditorStore.getState().tabs[0].name).toBe("renamed.md");
  });

  it("reopens closed files, handles missing recent files with warning dialog, and clears recents", async () => {
    const reopened = makeTab({ id: "reopen-1", name: "old.md" });
    recentMocks.reopenLastClosedFile.mockResolvedValueOnce({
      tab: reopened,
      remainingClosed: [],
    });

    await useEditorStore.getState().reopenClosedFile();
    expect(useEditorStore.getState().activeTabId).toBe("reopen-1");

    const entry: RecentFileEntry = {
      name: "gone.md",
      handle: { kind: "file", name: "gone.md" } as FileSystemFileHandle,
      lastOpenedAt: 1,
    };
    recentMocks.openRecentFile.mockResolvedValueOnce(null);
    await useEditorStore.getState().openRecentFile(entry);
    expect(dialogMocks.alert).toHaveBeenCalledTimes(1);

    await useEditorStore.getState().clearRecentFiles();
    expect(recentMocks.clearRecentFiles).toHaveBeenCalledTimes(1);
    expect(useEditorStore.getState().recentFiles).toEqual([]);
  });
});
