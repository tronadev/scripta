import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("pyodideService", () => {
  beforeEach(() => {
    vi.resetModules();
    delete window.pyodideInstance;
    delete window.loadPyodide;
    document
      .querySelectorAll('script[src*="pyodide"]')
      .forEach((el) => el.remove());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resets cached promise on load failure so subsequent calls can retry", async () => {
    const mockPyodide = {
      runPythonAsync: vi.fn(),
      setStdout: vi.fn(),
      setStderr: vi.fn(),
      setStdin: vi.fn(),
    };

    const originalAppend = document.head.appendChild.bind(document.head);
    let attempts = 0;

    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (node instanceof HTMLScriptElement && node.src.includes("pyodide")) {
        attempts += 1;
        queueMicrotask(() => {
          if (attempts === 1) {
            node.onerror?.(new Event("error"));
          } else {
            window.loadPyodide = vi.fn().mockResolvedValue(mockPyodide);
            node.onload?.(new Event("load"));
          }
        });
      }
      return originalAppend(node);
    });

    const { getPyodide } = await import("../pyodideService");

    await expect(getPyodide()).rejects.toThrow(
      "Failed to load Pyodide WebAssembly script from CDN",
    );

    const instance = await getPyodide();
    expect(instance).toBe(mockPyodide);
    expect(attempts).toBe(2);
  });
});
