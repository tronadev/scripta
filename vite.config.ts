import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import packageJson from "./package.json" with { type: "json" };
import { extractWhatsNewMarkdown } from "./scripts/generateWhatsNew.ts";
import type { Plugin } from "vite";

function generateVersionJsonPlugin(): Plugin {
  return {
    name: "generate-version-json",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify(
          {
            version: packageJson.version,
            buildTime: Date.now(),
          },
          null,
          2,
        ),
      });
    },
  };
}

function readWhatsNewFromChangelog(): string {
  const changelogPath = path.resolve(process.cwd(), "CHANGELOG.md");
  const changelog = fs.existsSync(changelogPath)
    ? fs.readFileSync(changelogPath, "utf8")
    : "";
  return extractWhatsNewMarkdown(changelog, packageJson.version);
}

/**
 * Generates `data/WHATS_NEW.md` once per Vite process (startup/restart) with zero
 * filesystem watchers or per-request disk reads:
 * - In `vite dev`, serves `/data/WHATS_NEW.md` from memory.
 * - In `vite build` / CI, emits `dist/data/WHATS_NEW.md`.
 */
function generateWhatsNewPlugin(): Plugin {
  let cachedSource = "";

  return {
    name: "generate-whats-new",
    buildStart() {
      cachedSource = readWhatsNewFromChangelog();
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? "").split("?")[0];
        if (pathname !== "/data/WHATS_NEW.md") {
          next();
          return;
        }
        if (!cachedSource) {
          cachedSource = readWhatsNewFromChangelog();
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/markdown; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.end(cachedSource);
      });
    },
    generateBundle() {
      if (!cachedSource) {
        cachedSource = readWhatsNewFromChangelog();
      }
      this.emitFile({
        type: "asset",
        fileName: "data/WHATS_NEW.md",
        source: cachedSource,
      });
    },
  };
}

/**
 * Strips legacy .woff and .ttf @font-face fallbacks from KaTeX CSS so only
 * modern .woff2 fonts are emitted into dist/assets/ (~798 KB smaller build).
 */
function stripLegacyKatexFontsPlugin(): Plugin {
  return {
    name: "strip-legacy-katex-fonts",
    enforce: "pre",
    transform(code, id) {
      const cleanId = id.split("?")[0];
      if (!cleanId.includes("katex") || !cleanId.endsWith(".css")) {
        return null;
      }
      const next = code
        .replace(/,\s*url\([^)]*KaTeX_[^)]+\.woff\)\s*format\("woff"\)/g, "")
        .replace(
          /,\s*url\([^)]*KaTeX_[^)]+\.ttf\)\s*format\("truetype"\)/g,
          "",
        );
      return next === code ? null : { code: next, map: null };
    },
  };
}

const MERMAID_RUNTIME_REGEX =
  /\/assets\/(?:.*Diagram-|.*diagram-|mermaid|elk-|cytoscape|cose-bilkent|dagre|graphlib|rough\.esm|chunk-|.*-definition-|swimlanes|railroad|wardley|treemap|treeView|radar|packet|pie-|gitGraph-|info-|architecture-|eventmodeling|sizeCapture-|cynefin-|MermaidAdapter-|MermaidExportMenu-|mermaidExportService-)/i;
const LATEX_RUNTIME_REGEX = /\/assets\/(?:katex|KaTeX_|LatexAdapter-)/i;
const CODEMIRROR_LANG_RUNTIME_REGEX = /\/assets\/(?:lang-|stex-)/i;
const OPTIONAL_ASSET_RUNTIME_REGEX =
  /(?:\/assets\/InsertCharacterModal-|\/assets\/EmoticonsTab-|\/assets\/ScriptManagerModal-|\/assets\/CloudSyncModal-|\/assets\/ConflictResolverModal-|\/assets\/DomainMigrationModal-|\/data\/special-characters\.json|\/data\/emoticons\.json)/i;

// https://vite.dev/config/
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (
            id.includes("node_modules/react/") ||
            id.includes("node_modules/react-dom/") ||
            id.includes("node_modules/zustand/")
          ) {
            return "react-vendor";
          }
          if (id.includes("node_modules/@codemirror/lang-javascript/")) {
            return "lang-javascript";
          }
          if (id.includes("node_modules/@codemirror/lang-markdown/")) {
            return "lang-markdown";
          }
          if (id.includes("node_modules/@codemirror/lang-html/")) {
            return "lang-html";
          }
          if (id.includes("node_modules/@codemirror/lang-css/")) {
            return "lang-css";
          }
          if (id.includes("node_modules/@codemirror/lang-json/")) {
            return "lang-json";
          }
          if (id.includes("node_modules/@codemirror/lang-python/")) {
            return "lang-python";
          }
          if (id.includes("node_modules/@codemirror/legacy-modes/")) {
            return "lang-legacy";
          }
          if (
            id.includes("node_modules/@codemirror/") ||
            id.includes("node_modules/codemirror/")
          ) {
            return "codemirror-vendor";
          }
          if (id.includes("node_modules/@dnd-kit/")) {
            return "ui-vendor";
          }
          if (
            id.includes("node_modules/dayjs/") ||
            id.includes("node_modules/d3-") ||
            id.includes("node_modules/khroma/") ||
            id.includes("node_modules/stylis/") ||
            id.includes("node_modules/dagre-d3-es/") ||
            id.includes("node_modules/langium/") ||
            id.includes("node_modules/chevrotain/")
          ) {
            return "mermaid-deps";
          }
          return undefined;
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    stripLegacyKatexFontsPlugin(),
    generateVersionJsonPlugin(),
    generateWhatsNewPlugin(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg"],
      manifest: {
        name: "Scripta - Text Editor & Live Viewer",
        short_name: "Scripta",
        description:
          "High-performance hybrid text editor and live document viewer with Markdown, Mermaid, and File System Access",
        theme_color: "#181825",
        background_color: "#181825",
        display: "standalone",
        orientation: "any",
        start_url: "/",
        icons: [
          {
            src: "/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        globIgnores: [
          "**/assets/*Diagram-*.js",
          "**/assets/*diagram-*.js",
          "**/assets/mermaid*.js",
          "**/assets/elk-*.js",
          "**/assets/cytoscape*.js",
          "**/assets/cose-bilkent*.js",
          "**/assets/dagre*.js",
          "**/assets/graphlib*.js",
          "**/assets/rough*.js",
          "**/assets/chunk-*.js",
          "**/assets/*-definition-*.js",
          "**/assets/swimlanes*.js",
          "**/assets/railroad*.js",
          "**/assets/wardley*.js",
          "**/assets/treemap*.js",
          "**/assets/treeView*.js",
          "**/assets/radar*.js",
          "**/assets/packet*.js",
          "**/assets/pie-*.js",
          "**/assets/gitGraph-*.js",
          "**/assets/info-*.js",
          "**/assets/architecture-*.js",
          "**/assets/eventmodeling*.js",
          "**/assets/sizeCapture-*.js",
          "**/assets/cynefin-*.js",
          "**/assets/MermaidAdapter-*.js",
          "**/assets/MermaidExportMenu-*.js",
          "**/assets/mermaidExportService-*.js",
          "**/og-preview.svg",
          "**/assets/katex*.{js,css}",
          "**/assets/LatexAdapter-*.{js,css}",
          "**/assets/KaTeX_*.woff2",
          "**/assets/lang-*.js",
          "**/assets/stex-*.js",
          "**/assets/InsertCharacterModal-*.js",
          "**/assets/EmoticonsTab-*.js",
          "**/assets/ScriptManagerModal-*.js",
          "**/assets/CloudSyncModal-*.js",
          "**/assets/ConflictResolverModal-*.js",
          "**/assets/DomainMigrationModal-*.js",
          "**/data/special-characters.json",
          "**/data/emoticons.json",
        ],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/pyodide\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "pyodide-cdn-cache",
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/npm\/typescript@.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "ts-intellisense-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: MERMAID_RUNTIME_REGEX,
            handler: "CacheFirst",
            options: {
              cacheName: "mermaid-engine-cache",
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: LATEX_RUNTIME_REGEX,
            handler: "CacheFirst",
            options: {
              cacheName: "latex-katex-cache",
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: CODEMIRROR_LANG_RUNTIME_REGEX,
            handler: "CacheFirst",
            options: {
              cacheName: "codemirror-langs-cache",
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: OPTIONAL_ASSET_RUNTIME_REGEX,
            handler: "CacheFirst",
            options: {
              cacheName: "optional-assets-cache",
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/data\/WHATS_NEW\.md/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "whats-new-cache",
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});
