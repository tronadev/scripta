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

  it("preloads all core Pyodide artifacts directly into CacheStorage with progress", async () => {
    const stored = new Map<string, Response>();
    const mockCache = {
      match: vi.fn(async (url: string) => stored.get(url)),
      put: vi.fn(async (url: string, res: Response) => {
        stored.set(url, res);
      }),
    };
    Object.defineProperty(window, "caches", {
      value: { open: vi.fn(async () => mockCache) },
      configurable: true,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        return new Response(`body:${url}`, {
          status: 200,
          headers: { "content-length": "1024" },
        });
      }),
    );

    const {
      preloadPyodideAssets,
      PYODIDE_CORE_FILES,
      PYODIDE_CDN_BASE,
    } = await import("../pyodideService");

    const progress: Array<{ loadedFiles: number; totalFiles: number }> = [];
    await preloadPyodideAssets((p) => {
      progress.push({ loadedFiles: p.loadedFiles, totalFiles: p.totalFiles });
    });

    expect(mockCache.put).toHaveBeenCalledTimes(PYODIDE_CORE_FILES.length);
    for (const file of PYODIDE_CORE_FILES) {
      expect(stored.has(`${PYODIDE_CDN_BASE}${file}`)).toBe(true);
    }
    expect(progress[0]).toEqual({
      loadedFiles: 0,
      totalFiles: PYODIDE_CORE_FILES.length,
    });
    expect(progress[progress.length - 1]).toEqual({
      loadedFiles: PYODIDE_CORE_FILES.length,
      totalFiles: PYODIDE_CORE_FILES.length,
    });

    vi.unstubAllGlobals();
  });
});
