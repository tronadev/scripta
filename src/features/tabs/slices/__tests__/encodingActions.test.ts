import { describe, it, expect, vi, beforeEach } from "vitest";
import type { FileTab } from "../../../../core/types/file.types";
import {
  clearRawBuffers,
  encodeString,
  getRawBuffer,
  hasRawBuffer,
  setRawBuffer,
} from "../../../../core/encoding";

const dialogMocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  alert: vi.fn(),
}));

vi.mock("../../../../core/utils/idbStorage", () => ({
  saveSessionTabs: vi.fn().mockResolvedValue(undefined),
  loadSessionTabs: vi.fn().mockResolvedValue(null),
  saveSettings: vi.fn().mockResolvedValue(undefined),
  loadSettings: vi.fn().mockResolvedValue(null),
}));

vi.mock("../../../../shared/dialog/dialogStore", () => ({
  dialog: dialogMocks,
}));

import { useEditorStore } from "../../store";

function makeTab(overrides: Partial<FileTab> = {}): FileTab {
  return {
    id: "tab-1",
    name: "doc.txt",
    content: "café",
    savedContent: "café",
    language: "plaintext",
    isModified: false,
    encoding: "UTF-8",
    savedEncoding: "UTF-8",
    lineEnding: "LF",
    ...overrides,
  };
}

describe("encodingActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearRawBuffers();
    useEditorStore.setState({
      tabs: [makeTab()],
      tabGroups: [],
      activeTabId: "tab-1",
      recentTabIds: ["tab-1"],
      flushCurrentTabContent: undefined,
    });
  });

  it("reopens clean tab with another encoding without marking it modified", async () => {
    const cp1252Bytes = encodeString("café\r\n", "ANSI");
    setRawBuffer("tab-1", cp1252Bytes);
    const flush = vi.fn();
    useEditorStore.setState({
      tabs: [makeTab({ content: "caf", savedContent: "caf" })],
      flushCurrentTabContent: flush,
    });

    await useEditorStore.getState().setEncodingForActiveTab("ANSI");
    expect(flush).toHaveBeenCalledTimes(1);
    const updated = useEditorStore.getState().tabs[0];
    expect(updated.encoding).toBe("ANSI");
    expect(updated.savedEncoding).toBe("ANSI");
    expect(updated.content).toBe("café\r\n");
    expect(updated.lineEnding).toBe("CRLF");
    expect(updated.isModified).toBe(false);
    expect(dialogMocks.confirm).not.toHaveBeenCalled();
  });

  it("confirms before discarding unsaved edits when reopening with another encoding", async () => {
    setRawBuffer("tab-1", encodeString("disk", "UTF-8"));
    useEditorStore.setState({
      tabs: [
        makeTab({
          encoding: "ANSI",
          savedEncoding: "ANSI",
          content: "unsaved edit",
          savedContent: "disk",
          isModified: true,
        }),
      ],
    });

    dialogMocks.confirm.mockResolvedValueOnce(false);
    await useEditorStore.getState().setEncodingForActiveTab("UTF-8");
    expect(useEditorStore.getState().tabs[0].content).toBe("unsaved edit");
    expect(useEditorStore.getState().tabs[0].encoding).toBe("ANSI");

    dialogMocks.confirm.mockResolvedValueOnce(true);
    await useEditorStore.getState().setEncodingForActiveTab("UTF-8");
    expect(useEditorStore.getState().tabs[0].content).toBe("disk");
    expect(useEditorStore.getState().tabs[0].encoding).toBe("UTF-8");
    expect(useEditorStore.getState().tabs[0].isModified).toBe(false);
  });

  it("tracks savedEncoding accurately on convert round-trip without overwriting original raw bytes", async () => {
    const originalBytes = new Uint8Array([0x63, 0x61, 0x66, 0xe9]); // CP1252 "café"
    setRawBuffer("tab-1", originalBytes);

    await useEditorStore.getState().convertEncodingForActiveTab("UTF-8-BOM");
    let tab = useEditorStore.getState().tabs[0];
    expect(tab.encoding).toBe("UTF-8-BOM");
    expect(tab.isModified).toBe(true);
    // Original raw bytes remain untouched so "Reopen with Encoding" still works
    expect(getRawBuffer("tab-1")).toBe(originalBytes);

    await useEditorStore.getState().convertEncodingForActiveTab("UTF-8");
    tab = useEditorStore.getState().tabs[0];
    expect(tab.encoding).toBe("UTF-8");
    expect(tab.isModified).toBe(false);
  });

  it("prompts on lossy conversion and updates content to match encoded bytes", async () => {
    useEditorStore.setState({
      tabs: [makeTab({ content: "Xin chào ✨", savedContent: "Xin chào ✨" })],
    });

    dialogMocks.confirm.mockResolvedValueOnce(false);
    await useEditorStore.getState().convertEncodingForActiveTab("ANSI");
    expect(useEditorStore.getState().tabs[0].encoding).toBe("UTF-8");

    dialogMocks.confirm.mockResolvedValueOnce(true);
    await useEditorStore.getState().convertEncodingForActiveTab("ANSI");
    const tab = useEditorStore.getState().tabs[0];
    expect(tab.encoding).toBe("ANSI");
    expect(tab.content).toBe("Xin chào ?");
    expect(tab.isModified).toBe(true);
  });

  it("ignores encoding changes on locked or image tabs", async () => {
    setRawBuffer("tab-1", encodeString("locked", "UTF-8"));
    useEditorStore.setState({
      tabs: [makeTab({ isLocked: true })],
    });
    await useEditorStore.getState().setEncodingForActiveTab("ANSI");
    await useEditorStore.getState().convertEncodingForActiveTab("UTF-8-BOM");
    expect(useEditorStore.getState().tabs[0].encoding).toBe("UTF-8");

    useEditorStore.setState({
      tabs: [makeTab({ imageDataUrl: "data:image/png;base64,AAAA" })],
    });
    await useEditorStore.getState().convertEncodingForActiveTab("UTF-8-BOM");
    expect(useEditorStore.getState().tabs[0].encoding).toBe("UTF-8");
  });

  it("cleans up rawBufferStore when closing tabs or hydrating legacy session", () => {
    setRawBuffer("tab-1", new Uint8Array([65]));
    useEditorStore.getState().closeTab("tab-1");
    expect(hasRawBuffer("tab-1")).toBe(false);

    const legacyTab = {
      ...makeTab({ id: "legacy-1" }),
      rawBuffer: { 0: 65, 1: 66 },
    } as unknown as FileTab;
    useEditorStore.getState().hydrateSession([legacyTab], "legacy-1");
    const hydrated = useEditorStore.getState().tabs[0];
    expect("rawBuffer" in hydrated).toBe(false);
    expect(hydrated.savedEncoding).toBe("UTF-8");
  });
});
