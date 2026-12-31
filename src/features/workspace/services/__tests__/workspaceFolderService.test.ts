import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { WorkspaceSession } from "../../../../core/types/workspace.types";

const idbMocks = vi.hoisted(() => ({
  saveFolderHandle: vi.fn().mockResolvedValue(undefined),
  loadFolderHandle: vi.fn(),
  saveWorkspace: vi.fn().mockResolvedValue(undefined),
  deleteFolderHandle: vi.fn().mockResolvedValue(undefined),
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
  loadWorkspaces: vi.fn().mockResolvedValue([]),
  deleteWorkspace: vi.fn().mockResolvedValue(undefined),
  saveActiveWorkspaceId: vi.fn().mockResolvedValue(undefined),
  loadActiveWorkspaceId: vi.fn().mockResolvedValue(null),
}));

const dialogMocks = vi.hoisted(() => ({
  alert: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../../../core/utils/idbStorage", () => idbMocks);
vi.mock("../../../../shared/dialog/dialogStore", () => ({
  dialog: dialogMocks,
}));

import { zipSync, strToU8 } from "fflate";
import {
  workspaceFolderService,
  buildWorkspaceFromZipBytes,
  SCRIPTA_METADATA_FILENAME,
} from "../workspaceFolderService";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { useEditorStore } from "../../../tabs/store";
import { workspaceCoordinator } from "../../../../app/coordinators/workspaceCoordinator";

function createMockDirHandle(
  name: string,
  files: Record<string, string> = {},
  permission: PermissionState = "granted",
) {
  const written = new Map<string, string>();
  const writtenBytes = new Map<string, Uint8Array>();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const makeFileObj = (content: string) => ({
    text: async () => content,
    arrayBuffer: async () => encoder.encode(content).buffer.slice(0),
  });
  const getFileHandle = vi.fn(
    async (fileName: string, options?: { create?: boolean }) => {
      if (!(fileName in files) && !options?.create) {
        throw new Error(`Not found: ${fileName}`);
      }
      const content = files[fileName] ?? "";
      return {
        kind: "file" as const,
        name: fileName,
        getFile: async () => makeFileObj(content),
        createWritable: async () => ({
          write: async (data: string | Uint8Array) => {
            if (typeof data === "string") {
              written.set(fileName, data);
            } else {
              writtenBytes.set(fileName, data);
              written.set(fileName, decoder.decode(data));
            }
          },
          close: async () => {},
        }),
      } as unknown as FileSystemFileHandle;
    },
  );

  const handle = {
    kind: "directory" as const,
    name,
    getFileHandle,
    queryPermission: vi.fn().mockResolvedValue(permission),
    requestPermission: vi.fn().mockResolvedValue(permission),
    entries: async function* () {
      for (const [k, v] of Object.entries(files)) {
        yield [
          k,
          {
            kind: "file" as const,
            name: k,
            getFile: async () => makeFileObj(v),
          },
        ];
      }
    },
  } as unknown as FileSystemDirectoryHandle;

  return { handle, written, writtenBytes, getFileHandle };
}

function makeWorkspace(overrides: Partial<WorkspaceSession> = {}): WorkspaceSession {
  return {
    id: "ws-1",
    name: "Docs",
    createdAt: 1000,
    updatedAt: 1000,
    activeTabId: "t1",
    tabs: [
      {
        id: "t1",
        name: "readme.md",
        content: "# First",
        savedContent: "# First",
        language: "markdown",
        isModified: false,
        encoding: "UTF-8",
        lineEnding: "LF",
      },
      {
        id: "t2",
        name: "readme.md",
        content: "# Duplicate",
        savedContent: "# Duplicate",
        language: "markdown",
        isModified: false,
        encoding: "UTF-8",
        lineEnding: "LF",
      },
    ],
    ...overrides,
  };
}

describe("workspaceFolderService", () => {
  const originalShowDir = (window as unknown as Record<string, unknown>)
    .showDirectoryPicker;
  const originalCreateObjUrl = URL.createObjectURL;
  const originalRevokeObjUrl = URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    const ws = makeWorkspace();
    useWorkspaceStore.setState({
      workspaces: [ws],
      activeWorkspaceId: ws.id,
      isLoading: false,
    });
    useEditorStore.setState({
      tabs: ws.tabs,
      activeTabId: ws.activeTabId,
      tabGroups: [],
    });
  });

  afterEach(() => {
    const win = window as unknown as Record<string, unknown>;
    if (originalShowDir === undefined) delete win.showDirectoryPicker;
    else win.showDirectoryPicker = originalShowDir;
    URL.createObjectURL = originalCreateObjUrl;
    URL.revokeObjectURL = originalRevokeObjUrl;
  });

  it("alerts when openFolderAsWorkspace is called without FSA support", async () => {
    delete (window as unknown as Record<string, unknown>).showDirectoryPicker;
    await workspaceFolderService.openFolderAsWorkspace();
    expect(dialogMocks.alert).toHaveBeenCalledTimes(1);
  });

  it("saves workspace tabs with deduplicated filenames and writes manifest", async () => {
    const { handle, written } = createMockDirHandle("my-folder");
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi
      .fn()
      .mockResolvedValue(handle);
    idbMocks.loadFolderHandle.mockResolvedValue(handle);

    const result = await workspaceFolderService.saveWorkspace("ws-1");
    expect(result).toBe("saved");
    expect(written.get("readme.md")).toBe("# First");
    expect(written.get("readme_2.md")).toBe("# Duplicate");

    const manifest = JSON.parse(written.get(SCRIPTA_METADATA_FILENAME)!);
    expect(manifest.scripta).toBe(true);
    expect(manifest.tabs.map((t: { file: string }) => t.file)).toEqual([
      "readme.md",
      "readme_2.md",
    ]);
  });

  it("returns no-folder and permission-denied codes cleanly", async () => {
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi.fn();

    idbMocks.loadFolderHandle.mockResolvedValueOnce(null);
    expect(await workspaceFolderService.saveWorkspace("ws-1")).toBe("no-folder");

    const { handle } = createMockDirHandle("locked", {}, "denied");
    idbMocks.loadFolderHandle.mockResolvedValueOnce(handle);
    expect(await workspaceFolderService.saveWorkspace("ws-1")).toBe(
      "permission-denied",
    );
  });

  it("falls back to ZIP download when FSA is unavailable", async () => {
    delete (window as unknown as Record<string, unknown>).showDirectoryPicker;
    const createUrl = vi.fn().mockReturnValue("blob:mock-zip");
    const revokeUrl = vi.fn();
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = revokeUrl;

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const result = await workspaceFolderService.saveWorkspace("ws-1");
    expect(result).toBe("zip-fallback");
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it("opens folder with manifest via applyWorkspaceSession", async () => {
    const manifest = {
      scripta: true,
      version: 1,
      id: "11111111-1111-1111-1111-111111111111",
      name: "Imported Folder",
      createdAt: 100,
      updatedAt: 200,
      activeTab: "a.md",
      tabs: [
        { file: "a.md", language: "markdown", encoding: "UTF-8", lineEnding: "LF" },
      ],
    };
    const { handle } = createMockDirHandle("docs", {
      [SCRIPTA_METADATA_FILENAME]: JSON.stringify(manifest),
      "a.md": "# From Disk",
    });
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi
      .fn()
      .mockResolvedValue(handle);

    const applySpy = vi
      .spyOn(workspaceCoordinator, "applyWorkspaceSession")
      .mockResolvedValue(makeWorkspace({ id: manifest.id, name: manifest.name }));

    await workspaceFolderService.openFolderAsWorkspace();
    expect(applySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        id: manifest.id,
        name: "Imported Folder",
        folderName: "docs",
      }),
      false,
    );
    expect(idbMocks.saveFolderHandle).toHaveBeenCalledWith(manifest.id, handle);
  });

  it("links, checks access, and unlinks folder handles", async () => {
    const { handle } = createMockDirHandle("linked-dir", {}, "granted");
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi
      .fn()
      .mockResolvedValue(handle);

    expect(await workspaceFolderService.linkFolderToWorkspace("ws-1")).toBe(true);
    expect(useWorkspaceStore.getState().workspaces[0].folderName).toBe(
      "linked-dir",
    );

    idbMocks.loadFolderHandle.mockResolvedValueOnce(handle);
    expect(await workspaceFolderService.checkFolderAccess("ws-1")).toBe(true);

    idbMocks.loadFolderHandle.mockResolvedValueOnce(null);
    expect(await workspaceFolderService.checkFolderAccess("ws-1")).toBeNull();

    await workspaceFolderService.unlinkFolder("ws-1");
    expect(idbMocks.deleteFolderHandle).toHaveBeenCalledWith("ws-1");
    expect(useWorkspaceStore.getState().workspaces[0].folderName).toBeUndefined();
  });

  it("imports workspace ZIP with manifest using a fresh workspace ID", () => {
    const manifest = {
      scripta: true,
      version: 1,
      id: "old-id-1234",
      name: "From Zip",
      description: "Archived notes",
      createdAt: 500,
      updatedAt: 600,
      activeTab: "second.ts",
      tabs: [
        { file: "first.md", language: "markdown", encoding: "UTF-8", lineEnding: "LF" },
        { file: "second.ts", language: "typescript", encoding: "UTF-8", lineEnding: "LF", isPinned: true },
      ],
    };
    const zipBytes = zipSync({
      [SCRIPTA_METADATA_FILENAME]: strToU8(JSON.stringify(manifest)),
      "first.md": strToU8("# One"),
      "second.ts": strToU8("export const x = 1;"),
    });

    const ws = buildWorkspaceFromZipBytes(zipBytes, "backup.zip");
    expect(ws.id).not.toBe("old-id-1234");
    expect(ws.name).toBe("From Zip");
    expect(ws.description).toBe("Archived notes");
    expect(ws.tabs).toHaveLength(2);
    expect(ws.tabs.find((t) => t.id === ws.activeTabId)?.name).toBe("second.ts");
    expect(ws.tabs.find((t) => t.name === "second.ts")?.isPinned).toBe(true);
  });

  it("filters zip-slip paths and OS junk when importing raw ZIP", () => {
    const zipBytes = zipSync({
      "notes.md": strToU8("# Safe"),
      "../evil.txt": strToU8("nope"),
      "__MACOSX/._notes.md": strToU8("junk"),
      ".DS_Store": strToU8("junk"),
    });

    const ws = buildWorkspaceFromZipBytes(zipBytes, "My_Notes.zip");
    expect(ws.name).toBe("My_Notes");
    expect(ws.tabs.map((t) => t.name)).toEqual(["notes.md"]);
  });

  it("throws when ZIP archive contains no importable text files", () => {
    const zipBytes = zipSync({
      "../unsafe.txt": strToU8("blocked"),
      ".DS_Store": strToU8("junk"),
    });

    expect(() => buildWorkspaceFromZipBytes(zipBytes, "empty.zip")).toThrow(
      /No importable text files/i,
    );
  });

  it("decodes BOM-encoded files accurately when importing a ZIP archive", async () => {
    const { encodeString } = await import("../../../../core/encoding");
    const zipBytes = zipSync({
      "utf16.txt": encodeString("Xin chào", "UTF-16 LE BOM"),
    });

    const ws = buildWorkspaceFromZipBytes(zipBytes, "encoded.zip");
    expect(ws.tabs[0].encoding).toBe("UTF-16 LE BOM");
    expect(ws.tabs[0].savedEncoding).toBe("UTF-16 LE BOM");
    expect(ws.tabs[0].content).toBe("Xin chào");
  });

  it("writes real BOM bytes when saving workspace folder tabs", async () => {
    const ws = makeWorkspace({
      tabs: [
        {
          id: "t1",
          name: "bom.txt",
          content: "Xin chào",
          savedContent: "Xin chào",
          language: "plaintext",
          isModified: false,
          encoding: "UTF-8-BOM",
          savedEncoding: "UTF-8-BOM",
          lineEnding: "LF",
        },
        {
          id: "t2",
          name: "utf16.txt",
          content: "Hi",
          savedContent: "Hi",
          language: "plaintext",
          isModified: false,
          encoding: "UTF-16 LE BOM",
          savedEncoding: "UTF-16 LE BOM",
          lineEnding: "LF",
        },
      ],
    });
    useWorkspaceStore.setState({ workspaces: [ws], activeWorkspaceId: ws.id });
    useEditorStore.setState({ tabs: ws.tabs, activeTabId: "t1" });

    const { handle, writtenBytes } = createMockDirHandle("bom-dir");
    (window as unknown as Record<string, unknown>).showDirectoryPicker = vi
      .fn()
      .mockResolvedValue(handle);
    idbMocks.loadFolderHandle.mockResolvedValue(handle);

    expect(await workspaceFolderService.saveWorkspace(ws.id)).toBe("saved");
    expect(Array.from(writtenBytes.get("bom.txt")?.slice(0, 3) ?? [])).toEqual([
      0xef, 0xbb, 0xbf,
    ]);
    expect(Array.from(writtenBytes.get("utf16.txt")?.slice(0, 2) ?? [])).toEqual([
      0xff, 0xfe,
    ]);
  });
});
