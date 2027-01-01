import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_HOMEPAGE, APP_TITLE } from "../../../../core/constants/app";
import {
  copyAppLink,
  copyDocumentContent,
  getShareableAppUrl,
  shareApp,
  shareDocument,
  supportsNativeShare,
} from "../shareService";

describe("shareService", () => {
  const originalNavigator = globalThis.navigator;
  const originalLocation = window.location;

  const mockLocation = (url: string) => {
    const parsed = new URL(url);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        origin: parsed.origin,
        href: parsed.href,
      },
    });
  };

  const mockNavigator = (overrides: Partial<Navigator>) => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        ...originalNavigator,
        share: undefined,
        canShare: undefined,
        clipboard: undefined,
        ...overrides,
      },
    });
  };

  beforeEach(() => {
    mockLocation("http://localhost:5173/");
    mockNavigator({});
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: originalNavigator,
    });
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.restoreAllMocks();
  });

  describe("getShareableAppUrl", () => {
    it("falls back to APP_HOMEPAGE for localhost and private hosts", () => {
      for (const url of [
        "http://localhost:5173/",
        "http://127.0.0.1:4173/",
        "http://192.168.1.25:5173/",
        "http://10.0.0.5:3000/",
        "http://172.16.0.2:8080/",
        "http://my-laptop.local:5173/",
      ]) {
        mockLocation(url);
        expect(getShareableAppUrl()).toBe(APP_HOMEPAGE);
      }
    });

    it("preserves public HTTPS origins", () => {
      mockLocation("https://scripta.example.com/editor");
      expect(getShareableAppUrl()).toBe("https://scripta.example.com");
    });
  });

  describe("supportsNativeShare", () => {
    it("returns false when navigator.share is missing", () => {
      mockNavigator({ share: undefined });
      expect(supportsNativeShare()).toBe(false);
    });

    it("returns true when navigator.share is a function", () => {
      mockNavigator({ share: vi.fn() });
      expect(supportsNativeShare()).toBe(true);
    });
  });

  describe("copyDocumentContent", () => {
    it("rejects empty documents without overwriting clipboard", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      mockNavigator({
        clipboard: { writeText } as unknown as Clipboard,
      });

      const res = await copyDocumentContent("");
      expect(res.success).toBe(false);
      expect(res.action).toBe("failed");
      expect(res.message).toBe("Document is empty");
      expect(writeText).not.toHaveBeenCalled();
    });

    it("copies content to clipboard when available", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      mockNavigator({
        clipboard: { writeText } as unknown as Clipboard,
      });

      const res = await copyDocumentContent("hello world");
      expect(res.success).toBe(true);
      expect(res.action).toBe("copied-content");
      expect(writeText).toHaveBeenCalledWith("hello world");
    });

    it("returns failed when clipboard API is unavailable", async () => {
      mockNavigator({ clipboard: undefined });
      const res = await copyDocumentContent("hello world");
      expect(res.success).toBe(false);
      expect(res.action).toBe("failed");
    });
  });

  describe("shareDocument", () => {
    it("rejects empty documents", async () => {
      const share = vi.fn();
      mockNavigator({ share });
      const res = await shareDocument("empty.txt", "");
      expect(res.success).toBe(false);
      expect(res.message).toBe("Document is empty");
      expect(share).not.toHaveBeenCalled();
    });

    it("shares file when canShare({ files }) returns true", async () => {
      const share = vi.fn().mockResolvedValue(undefined);
      const canShare = vi.fn().mockReturnValue(true);
      mockNavigator({ share, canShare });

      const res = await shareDocument("notes.txt", "abc");
      expect(res.success).toBe(true);
      expect(res.action).toBe("shared-file");
      expect(share).toHaveBeenCalledTimes(1);
    });

    it("falls back to text share when file sharing is unsupported", async () => {
      const share = vi.fn().mockResolvedValue(undefined);
      const canShare = vi.fn().mockReturnValue(false);
      mockNavigator({ share, canShare });

      const res = await shareDocument("uuids.js", "console.log(1)");
      expect(res.success).toBe(true);
      expect(res.action).toBe("shared-text");
      expect(share).toHaveBeenCalledWith({
        title: "uuids.js",
        text: "console.log(1)",
      });
    });

    it("returns cancelled when user aborts share sheet", async () => {
      const abortErr = Object.assign(new Error("aborted"), {
        name: "AbortError",
      });
      const share = vi.fn().mockRejectedValue(abortErr);
      mockNavigator({ share });

      const res = await shareDocument("notes.txt", "abc");
      expect(res.success).toBe(false);
      expect(res.action).toBe("cancelled");
    });

    it("falls back to clipboard when native share throws non-abort error", async () => {
      const share = vi.fn().mockRejectedValue(new Error("boom"));
      const writeText = vi.fn().mockResolvedValue(undefined);
      mockNavigator({
        share,
        clipboard: { writeText } as unknown as Clipboard,
      });

      const res = await shareDocument("notes.txt", "abc");
      expect(res.success).toBe(true);
      expect(res.action).toBe("copied-content");
      expect(writeText).toHaveBeenCalledWith("abc");
    });
  });

  describe("shareApp & copyAppLink", () => {
    it("shares APP_HOMEPAGE when running on localhost", async () => {
      const share = vi.fn().mockResolvedValue(undefined);
      mockNavigator({ share });

      const res = await shareApp();
      expect(res.success).toBe(true);
      expect(res.action).toBe("shared-app");
      expect(share).toHaveBeenCalledWith(
        expect.objectContaining({ title: APP_TITLE, url: APP_HOMEPAGE }),
      );
    });

    it("copies APP_HOMEPAGE on localhost and returns failed without clipboard", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      mockNavigator({
        clipboard: { writeText } as unknown as Clipboard,
      });

      const ok = await copyAppLink();
      expect(ok.success).toBe(true);
      expect(writeText).toHaveBeenCalledWith(APP_HOMEPAGE);

      mockNavigator({ clipboard: undefined });
      const fail = await copyAppLink();
      expect(fail.success).toBe(false);
      expect(fail.action).toBe("failed");
    });
  });
});
