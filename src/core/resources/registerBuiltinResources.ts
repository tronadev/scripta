import { OptionalResourceRegistry } from "./resourceRegistry";

export const PYODIDE_CACHE_NAME = "pyodide-cdn-cache";
export const TS_INTELLISENSE_CACHE_NAME = "ts-intellisense-cache";
export const MERMAID_CACHE_NAME = "mermaid-engine-cache";
export const LATEX_CACHE_NAME = "latex-katex-cache";
export const CODEMIRROR_LANGS_CACHE_NAME = "codemirror-langs-cache";

export const resourceRegistry = new OptionalResourceRegistry();

let initialized = false;

/**
 * Composition root registering built-in optional resource groups once.
 * Concrete preloaders are dynamically imported to keep the core bundle minimal.
 */
export function ensureBuiltinResourcesRegistered(): OptionalResourceRegistry {
  if (initialized) return resourceRegistry;
  initialized = true;

  resourceRegistry.register({
    id: "pyodide",
    name: "Python WASM (Pyodide)",
    description: "In-browser Python runtime for offline execution.",
    cacheName: PYODIDE_CACHE_NAME,
    estimatedSizeLabel: "~15 MB",
    matches: (cacheName, url) =>
      cacheName === PYODIDE_CACHE_NAME ||
      url.includes("cdn.jsdelivr.net/pyodide"),
    preload: async (onProgress) => {
      onProgress?.({
        loadedFiles: 0,
        totalFiles: 1,
        currentFile: "pyodide.js",
      });
      const { getPyodide } = await import(
        "../../features/preview/services/pyodideService"
      );
      await getPyodide();
      onProgress?.({
        loadedFiles: 1,
        totalFiles: 1,
        currentFile: "pyodide.js",
      });
    },
  });

  resourceRegistry.register({
    id: "ts-intellisense",
    name: "JS/TS IntelliSense Engine",
    description:
      "Full TypeScript Language Service worker for deep type inference and completions in Script Editor.",
    cacheName: TS_INTELLISENSE_CACHE_NAME,
    estimatedSizeLabel: "~9.8 MB",
    matches: (cacheName, url) =>
      cacheName === TS_INTELLISENSE_CACHE_NAME ||
      url.includes("cdn.jsdelivr.net/npm/typescript@"),
    preload: async (onProgress) => {
      const { preloadTsIntelliSenseAssets } = await import(
        "../../features/scripts/completion/tsIntelliSenseAssets"
      );
      await preloadTsIntelliSenseAssets(onProgress);
    },
  });

  resourceRegistry.register({
    id: "mermaid",
    name: "Mermaid & Diagram Engines",
    description:
      "Diagram parser, ELK, Dagre, and Cytoscape layout engines for flowcharts & graphs.",
    cacheName: MERMAID_CACHE_NAME,
    matches: (cacheName, url) =>
      cacheName === MERMAID_CACHE_NAME ||
      /(?:mermaid|elk-|cytoscape|dagre|cose-bilkent|diagram)/i.test(url),
  });

  resourceRegistry.register({
    id: "latex",
    name: "LaTeX & KaTeX Fonts",
    description:
      "KaTeX math typesetting engine and academic .woff2 font files.",
    cacheName: LATEX_CACHE_NAME,
    matches: (cacheName, url) =>
      cacheName === LATEX_CACHE_NAME || /(?:katex|latexadapter)/i.test(url),
  });

  resourceRegistry.register({
    id: "codemirror-langs",
    name: "CodeMirror Language Packs",
    description: "On-demand syntax highlighters for code & markup.",
    cacheName: CODEMIRROR_LANGS_CACHE_NAME,
    matches: (cacheName, url) =>
      cacheName === CODEMIRROR_LANGS_CACHE_NAME ||
      /(?:@codemirror\/lang-|codemirror\/lang-|\/lang-[a-z]+-|legacy-modes|stex)/i.test(
        url,
      ),
  });

  return resourceRegistry;
}
