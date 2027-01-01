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
  buildWorkspaceZipBytes,
  buildWorkspaceFromZipBytes,
  SCRIPTA_METADATA_FILENAME,
} from "../workspaceFolderService";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { workspaceKeyring } from "../../security/workspaceKeyring";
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
    workspaceKeyring.lockAll(false);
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
    workspaceKeyring.lockAll(false);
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

  it("round-trips workspace ZIP preserving previewType, encodings, bookmarks, activeTab, tabGroups, and tabCount", () => {
    const ws = makeWorkspace({
      name: "Full Roundtrip",
      description: "Complete metadata test",
      activeTabId: "t-svg",
      tabGroups: [
        { id: "grp-docs", name: "Docs", color: "emerald", collapsed: true },
        { id: "grp-empty", name: "Empty", color: "slate" },
      ],
      tabs: [
        {
          id: "t-md",
          name: "guide.md",
          content: "# Hello\nXin chào",
          savedContent: "# Hello\nXin chào",
          language: "markdown",
          previewType: "markdown",
          isModified: false,
          encoding: "UTF-8-BOM",
          savedEncoding: "UTF-8-BOM",
          lineEnding: "LF",
          isPinned: true,
          bookmarks: [1, 2],
          groupId: "grp-docs",
        },
        {
          id: "t-svg",
          name: "icon.svg",
          content: "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
          savedContent: "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
          language: "svg",
          previewType: "svg",
          isModified: false,
          encoding: "UTF-16 LE BOM",
          savedEncoding: "UTF-16 LE BOM",
          lineEnding: "CRLF",
          isLocked: true,
          groupId: "grp-docs",
        },
        {
          id: "t-json",
          name: "data.json",
          content: '{"ok":true}',
          savedContent: '{"ok":true}',
          language: "json",
          previewType: "json",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t-mmd",
          name: "flow.mmd",
          content: "flowchart TD\nA-->B",
          savedContent: "flowchart TD\nA-->B",
          language: "mermaid",
          previewType: "mermaid",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
    });

    const { zipBytes, exportedCount, skippedImageCount } =
      buildWorkspaceZipBytes(ws);
    expect(exportedCount).toBe(4);
    expect(skippedImageCount).toBe(0);

    const restored = buildWorkspaceFromZipBytes(zipBytes, "roundtrip.zip");
    expect(restored.name).toBe("Full Roundtrip");
    expect(restored.description).toBe("Complete metadata test");
    expect(restored.tabCount).toBe(4);
    expect(restored.tabs).toHaveLength(4);

    // Only referenced group is restored, with remapped UUID
    expect(restored.tabGroups).toHaveLength(1);
    const restoredGroup = restored.tabGroups![0];
    expect(restoredGroup.id).not.toBe("grp-docs");
    expect(restoredGroup.name).toBe("Docs");
    expect(restoredGroup.color).toBe("emerald");
    expect(restoredGroup.collapsed).toBe(true);

    const md = restored.tabs.find((t) => t.name === "guide.md")!;
    expect(md.previewType).toBe("markdown");
    expect(md.encoding).toBe("UTF-8-BOM");
    expect(md.isPinned).toBe(true);
    expect(md.bookmarks).toEqual([1, 2]);
    expect(md.groupId).toBe(restoredGroup.id);

    const svg = restored.tabs.find((t) => t.name === "icon.svg")!;
    expect(svg.id).toBe(restored.activeTabId);
    expect(svg.previewType).toBe("svg");
    expect(svg.encoding).toBe("UTF-16 LE BOM");
    expect(svg.lineEnding).toBe("CRLF");
    expect(svg.isLocked).toBe(true);
    expect(svg.groupId).toBe(restoredGroup.id);

    expect(restored.tabs.find((t) => t.name === "data.json")?.previewType).toBe(
      "json",
    );
    expect(restored.tabs.find((t) => t.name === "flow.mmd")?.previewType).toBe(
      "mermaid",
    );
  });

  it("exports live editor tabs for an unlocked encrypted workspace", async () => {
    const mockDek = {} as CryptoKey;
    const vaultWs = makeWorkspace({
      id: "vault-ws",
      name: "Secret Vault",
      tabs: [],
      activeTabId: null,
      vault: {
        version: 2,
        kdf: "PBKDF2-SHA256",
        iterations: 1000,
        salt: "c2FsdA==",
        wrappedDek: "d3JhcHBlZA==",
        wrappedDekIv: "aXY=",
      },
    });
    const liveTab = {
      id: "live-1",
      name: "secret.md",
      content: "decrypted content",
      savedContent: "decrypted content",
      language: "markdown" as const,
      previewType: "markdown" as const,
      isModified: false,
      encoding: "UTF-8" as const,
      lineEnding: "LF" as const,
    };

    workspaceKeyring.setKey("vault-ws", mockDek);
    useWorkspaceStore.setState({
      workspaces: [vaultWs],
      activeWorkspaceId: "vault-ws",
    });
    useEditorStore.setState({
      tabs: [liveTab],
      activeTabId: "live-1",
      tabGroups: [],
    });

    let capturedBlob: Blob | null = null;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return "blob:vault-zip";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    const result = await workspaceFolderService.downloadWorkspaceAsZip(vaultWs);
    expect(result).toEqual({ exportedCount: 1, skippedImageCount: 0 });
    expect(capturedBlob).not.toBeNull();

    const buf = new Uint8Array(await capturedBlob!.arrayBuffer());
    const restored = buildWorkspaceFromZipBytes(buf, "vault.zip");
    expect(restored.tabs).toHaveLength(1);
    expect(restored.tabs[0].content).toBe("decrypted content");
  });

  it("rejects exporting a locked encrypted workspace", async () => {
    const vaultWs = makeWorkspace({
      id: "locked-ws",
      name: "Locked Vault",
      tabs: [],
      activeTabId: null,
      vault: {
        version: 2,
        kdf: "PBKDF2-SHA256",
        iterations: 1000,
        salt: "c2FsdA==",
        wrappedDek: "d3JhcHBlZA==",
        wrappedDekIv: "aXY=",
      },
    });
    useWorkspaceStore.setState({
      workspaces: [vaultWs],
      activeWorkspaceId: "locked-ws",
    });
    useEditorStore.setState({ tabs: [], activeTabId: null, tabGroups: [] });

    await expect(
      workspaceFolderService.downloadWorkspaceAsZip(vaultWs),
    ).rejects.toThrow(/locked/i);
  });

  it("reads live useEditorStore tabs when active workspace snapshot is stale", async () => {
    const staleWs = makeWorkspace({
      tabs: [
        {
          id: "t1",
          name: "note.md",
          content: "old text",
          savedContent: "old text",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
    });
    useWorkspaceStore.setState({
      workspaces: [staleWs],
      activeWorkspaceId: staleWs.id,
    });
    useEditorStore.setState({
      tabs: [
        {
          ...staleWs.tabs[0],
          content: "fresh unsaved text",
          isModified: true,
        },
      ],
      activeTabId: "t1",
      tabGroups: [],
    });

    let capturedBlob: Blob | null = null;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return "blob:stale-check";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    await workspaceFolderService.downloadWorkspaceAsZip(staleWs);
    const buf = new Uint8Array(await capturedBlob!.arrayBuffer());
    const restored = buildWorkspaceFromZipBytes(buf, "fresh.zip");
    expect(restored.tabs[0].content).toBe("fresh unsaved text");
  });

  it("excludes image tabs from both ZIP and manifest and falls back activeTab", () => {
    const ws = makeWorkspace({
      activeTabId: "img-1",
      tabs: [
        {
          id: "img-1",
          name: "photo.png",
          content: "",
          savedContent: "",
          language: "plaintext",
          previewType: "image",
          imageDataUrl: "data:image/png;base64,AAAA",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t-txt",
          name: "notes.md",
          content: "hello",
          savedContent: "hello",
          language: "markdown",
          previewType: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
    });

    const { zipBytes, exportedCount, skippedImageCount } =
      buildWorkspaceZipBytes(ws);
    expect(exportedCount).toBe(1);
    expect(skippedImageCount).toBe(1);

    const restored = buildWorkspaceFromZipBytes(zipBytes, "mixed.zip");
    expect(restored.tabs.map((t) => t.name)).toEqual(["notes.md"]);
    expect(restored.activeTabId).toBe(restored.tabs[0].id);

    const imageOnlyWs = makeWorkspace({
      activeTabId: "img-1",
      tabs: [ws.tabs[0]],
    });
    expect(() => buildWorkspaceZipBytes(imageOnlyWs)).toThrow(
      /No exportable text files/i,
    );
  });

  it("sanitizes unsafe tab names on export so they round-trip cleanly", () => {
    const ws = makeWorkspace({
      tabs: [
        {
          id: "t1",
          name: "sub/dir.md",
          content: "slash",
          savedContent: "slash",
          language: "markdown",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t2",
          name: "../escape.txt",
          content: "dotdot",
          savedContent: "dotdot",
          language: "plaintext",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
        {
          id: "t3",
          name: ".workspace.scripta",
          content: "dotfile",
          savedContent: "dotfile",
          language: "plaintext",
          isModified: false,
          encoding: "UTF-8",
          lineEnding: "LF",
        },
      ],
    });

    const { zipBytes } = buildWorkspaceZipBytes(ws);
    const restored = buildWorkspaceFromZipBytes(zipBytes, "safe.zip");
    expect(restored.tabs).toHaveLength(3);
    expect(restored.tabs.map((t) => t.name)).toEqual([
      "sub_dir.md",
      "__escape.txt",
      "workspace.scripta",
    ]);
  });

  it("sets previewType and skips binary assets when importing a raw ZIP while keeping UTF-16 text", async () => {
    const { encodeString } = await import("../../../../core/encoding");
    const zipBytes = zipSync({
      "readme.md": strToU8("# Hi"),
      "photo.png": new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
      "utf16.txt": encodeString("Xin chào", "UTF-16 LE BOM"),
    });

    const ws = buildWorkspaceFromZipBytes(zipBytes, "raw.zip");
    expect(ws.tabCount).toBe(2);
    expect(ws.tabs.map((t) => t.name)).toEqual(["readme.md", "utf16.txt"]);
    expect(ws.tabs[0].previewType).toBe("markdown");
    expect(ws.tabs[1].encoding).toBe("UTF-16 LE BOM");
    expect(ws.tabs[1].previewType).toBe("text");
  });

  it("saves current workspace state before applying an imported ZIP workspace", async () => {
    const saveSpy = vi
      .spyOn(workspaceCoordinator, "saveCurrentWorkspaceState")
      .mockResolvedValue(undefined);
    const applySpy = vi
      .spyOn(workspaceCoordinator, "applyWorkspaceSession")
      .mockImplementation(async (ws) => ws);

    const zipBytes = zipSync({ "hello.md": strToU8("# Hello") });
    const mockFile = new File([zipBytes], "test.zip", {
      type: "application/zip",
    });

    const clickSpy = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(function (this: HTMLInputElement) {
        Object.defineProperty(this, "files", {
          value: [mockFile],
          configurable: true,
        });
        this.dispatchEvent(new Event("change"));
      });

    const result = await workspaceFolderService.importWorkspaceFromZip();
    expect(result).not.toBeNull();
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(applySpy).toHaveBeenCalledTimes(1);
    expect(saveSpy.mock.invocationCallOrder[0]).toBeLessThan(
      applySpy.mock.invocationCallOrder[0],
    );

    clickSpy.mockRestore();
  });
});
