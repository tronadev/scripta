import {
  fetchWithCache,
  PYODIDE_CACHE_NAME,
  type ResourceProgress,
} from "../../../core/resources";

export const PYODIDE_VERSION = "0.27.2";
export const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

export const PYODIDE_CORE_FILES: readonly string[] = [
  "pyodide.js",
  "pyodide.asm.js",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
];

export interface PyodideInterface {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
  setStdin: (options: { stdin: () => string | null }) => void;
  globals?: {
    set: (key: string, value: unknown) => void;
    delete?: (key: string) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInterface>;
    pyodideInstance?: PyodideInterface;
  }
}

let pyodidePromise: Promise<PyodideInterface> | null = null;

/**
 * Downloads and stores Pyodide core runtime artifacts directly in CacheStorage
 * so offline caching and Storage status work identically in dev mode and prod PWAs.
 */
export async function preloadPyodideAssets(
  onProgress?: (progress: ResourceProgress) => void,
): Promise<void> {
  const totalFiles = PYODIDE_CORE_FILES.length;
  let bytesLoaded = 0;

  for (let i = 0; i < totalFiles; i++) {
    const file = PYODIDE_CORE_FILES[i];
    const url = `${PYODIDE_CDN_BASE}${file}`;
    onProgress?.({
      loadedFiles: i,
      totalFiles,
      currentFile: file,
      bytesLoaded,
    });

    const response = await fetchWithCache(PYODIDE_CACHE_NAME, url, {
      cacheOnly: false,
    });
    if (!response) {
      throw new Error(`Failed to download ${file}.`);
    }

    const contentLength = response.headers?.get("content-length");
    if (contentLength) {
      const parsed = Number(contentLength);
      if (!Number.isNaN(parsed) && parsed > 0) {
        bytesLoaded += parsed;
      }
    }

    onProgress?.({
      loadedFiles: i + 1,
      totalFiles,
      currentFile: file,
      bytesLoaded,
    });
  }
}

export async function getPyodide(): Promise<PyodideInterface> {
  if (window.pyodideInstance) {
    return window.pyodideInstance;
  }

  if (pyodidePromise) {
    return pyodidePromise;
  }

  pyodidePromise = (async () => {
    try {
      // 1. Ensure pyodide.js script tag is in document
      if (!window.loadPyodide) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = `${PYODIDE_CDN_BASE}pyodide.js`;
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Failed to load Pyodide WebAssembly script from CDN'));
          document.head.appendChild(script);
        });
      }

      // 2. Load and initialize Pyodide
      if (window.loadPyodide) {
        const pyodide = await window.loadPyodide({
          indexURL: PYODIDE_CDN_BASE,
        });
        window.pyodideInstance = pyodide;
        return pyodide;
      }

      throw new Error('Pyodide loader not found on window');
    } catch (error) {
      pyodidePromise = null;
      throw error;
    }
  })();

  return pyodidePromise;
}
