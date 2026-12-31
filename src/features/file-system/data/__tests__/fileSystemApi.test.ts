import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { FileTab } from "../../../../core/types/file.types";

vi.mock("../../../../core/utils/downloadUtils", () => ({
  triggerFileDownload: vi.fn(),
}));

import { triggerFileDownload } from "../../../../core/utils/downloadUtils";

function createMockFileHandle(
  name: string,
  content: string,
  type = "text/plain",
  permission: PermissionState = "granted",
) {
  const write = vi.fn().mockResolvedValue(undefined);
  const close = vi.fn().mockResolvedValue(undefined);
  const fileBytes = new TextEncoder().encode(content);
  const file = {
    name,
    type,
    lastModified: 1700000000000,
    arrayBuffer: async () => fileBytes.buffer.slice(0),
    text: async () => content,
  } as unknown as File;

  return {
    handle: {
      kind: "file" as const,
      name,
      queryPermission: vi.fn().mockResolvedValue(permission),
      requestPermission: vi.fn().mockResolvedValue(permission),
      getFile: vi.fn().mockResolvedValue(file),
      createWritable: vi.fn().mockResolvedValue({ write, close }),
    } as unknown as FileSystemFileHandle,
    write,
    close,
  };
}

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "tab-1",
    name: "doc.md",
    content: "# Hello",
    savedContent: "",
    language: "markdown",
    isModified: true,
    encoding: "UTF-8",
    lineEnding: "LF",
    ...overrides,
  };
}

describe("fileSystemApi", () => {
  const originalShowOpen = (window as unknown as Record<string, unknown>)
    .showOpenFilePicker;
  const originalShowSave = (window as unknown as Record<string, unknown>)
    .showSaveFilePicker;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  afterEach(() => {
    const win = window as unknown as Record<string, unknown>;
    if (originalShowOpen === undefined) delete win.showOpenFilePicker;
    else win.showOpenFilePicker = originalShowOpen;
    if (originalShowSave === undefined) delete win.showSaveFilePicker;
    else win.showSaveFilePicker = originalShowSave;
  });

  it("reads text file from handle and detects language and encoding", async () => {
    const { handle } = createMockFileHandle("app.ts", "const x = 1;\n");
    const api = await import("../fileSystemApi");

    const tab = await api.createFileTabFromHandle(handle);
    expect(tab).not.toBeNull();
    expect(tab?.name).toBe("app.ts");
    expect(tab?.content).toBe("const x = 1;\n");
    expect(tab?.language).toBe("typescript");
    expect(tab?.isModified).toBe(false);
    expect(tab?.fileHandle).toBe(handle);
  });

  it("returns null from createFileTabFromHandle when permission is denied", async () => {
    const { handle } = createMockFileHandle("secret.txt", "nope", "text/plain", "denied");
    const api = await import("../fileSystemApi");

    expect(await api.createFileTabFromHandle(handle)).toBeNull();
  });

  it("opens local file via showOpenFilePicker and handles AbortError", async () => {
    const { handle } = createMockFileHandle("notes.md", "# Hi");
    const picker = vi
      .fn()
      .mockResolvedValueOnce([handle])
      .mockRejectedValueOnce(new DOMException("Cancelled", "AbortError"));
    (window as unknown as Record<string, unknown>).showOpenFilePicker = picker;

    const api = await import("../fileSystemApi");
    expect(api.isFileSystemAccessSupported).toBe(true);

    const tab = await api.openLocalFile();
    expect(tab?.name).toBe("notes.md");
    expect(tab?.content).toBe("# Hi");

    // On AbortError, openLocalFile should return null gracefully
    expect(await api.openLocalFile()).toBeNull();
  });

  it("falls back to <input type=file> when File System Access API is unavailable", async () => {
    delete (window as unknown as Record<string, unknown>).showOpenFilePicker;
    const api = await import("../fileSystemApi");
    expect(api.isFileSystemAccessSupported).toBe(false);

    const openPromise = api.openLocalFile();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    const mockFile = new File(["hello fallback"], "fallback.txt", {
      type: "text/plain",
    });
    Object.defineProperty(input, "files", { value: [mockFile] });
    await input.onchange?.(new Event("change"));

    const tab = await openPromise;
    expect(tab?.name).toBe("fallback.txt");
    expect(tab?.content).toBe("hello fallback");
  });

  it("saves directly via fileHandle when FSA is supported", async () => {
    (window as unknown as Record<string, unknown>).showOpenFilePicker = vi.fn();
    const { handle, write, close } = createMockFileHandle("doc.md", "old");
    const api = await import("../fileSystemApi");

    const updated = await api.saveExistingFile(makeTab({ fileHandle: handle }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(updated.isModified).toBe(false);
    expect(updated.savedContent).toBe("# Hello");
  });

  it("preserves tab state when showSaveFilePicker is aborted", async () => {
    (window as unknown as Record<string, unknown>).showOpenFilePicker = vi.fn();
    (window as unknown as Record<string, unknown>).showSaveFilePicker = vi
      .fn()
      .mockRejectedValue(new DOMException("Aborted", "AbortError"));
    const api = await import("../fileSystemApi");

    const original = makeTab();
    const result = await api.saveFileAs(original);
    expect(result).toBe(original);
    expect(triggerFileDownload).not.toHaveBeenCalled();
  });

  it("falls back to Blob download when FSA is unavailable", async () => {
    delete (window as unknown as Record<string, unknown>).showOpenFilePicker;
    delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
    const api = await import("../fileSystemApi");

    expect(api.canUseSaveFilePicker()).toBe(false);
    const updated = await api.saveFileAs(makeTab({ name: "export.md" }));
    expect(triggerFileDownload).toHaveBeenCalledTimes(1);
    expect(updated.isModified).toBe(false);
    expect(updated.savedContent).toBe("# Hello");
  });

  it("detects showSaveFilePicker capability independently", async () => {
    const win = window as unknown as Record<string, unknown>;
    delete win.showOpenFilePicker;
    win.showSaveFilePicker = vi
      .fn()
      .mockRejectedValue(new DOMException("Aborted", "AbortError"));
    const api = await import("../fileSystemApi");

    expect(api.canUseSaveFilePicker()).toBe(true);
    const original = makeTab();
    expect(await api.saveFileAs(original)).toBe(original);
    expect(triggerFileDownload).not.toHaveBeenCalled();
  });
});
