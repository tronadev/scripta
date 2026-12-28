import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const ASSETS_DIR = path.join(DIST_DIR, "assets");
const SRC_DIR = path.join(ROOT, "src");

const MAX_CRITICAL_GZIP_KB = 320;
const MAX_PRECACHE_RAW_MB = 2.0;

const errors = [];

// 1. Critical initial JS + CSS parsed from dist/index.html
const indexHtmlPath = path.join(DIST_DIR, "index.html");
if (!fs.existsSync(indexHtmlPath)) {
  console.error("ERROR: dist/index.html not found. Run `pnpm build` first.");
  process.exit(1);
}
const indexHtml = fs.readFileSync(indexHtmlPath, "utf8");
const criticalRefs = new Set();
for (const match of indexHtml.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)) {
  criticalRefs.add(match[1]);
}

let criticalRawBytes = 0;
let criticalGzipBytes = 0;
for (const relPath of criticalRefs) {
  const fullPath = path.join(DIST_DIR, relPath);
  if (!fs.existsSync(fullPath)) continue;
  const buf = fs.readFileSync(fullPath);
  criticalRawBytes += buf.length;
  criticalGzipBytes += zlib.gzipSync(buf).length;
}
const criticalGzipKB = criticalGzipBytes / 1024;
console.log(
  `Critical JS+CSS (${criticalRefs.size} files): ${(criticalRawBytes / 1024).toFixed(1)} KB raw | ${criticalGzipKB.toFixed(1)} KB gz (budget: <= ${MAX_CRITICAL_GZIP_KB} KB gz)`,
);
if (criticalGzipKB > MAX_CRITICAL_GZIP_KB) {
  errors.push(
    `Critical JS+CSS gzip size ${criticalGzipKB.toFixed(1)} KB exceeds budget of ${MAX_CRITICAL_GZIP_KB} KB.`,
  );
}

// 2. Workbox precache total raw size from dist/sw.js
const swPath = path.join(DIST_DIR, "sw.js");
if (!fs.existsSync(swPath)) {
  errors.push("dist/sw.js not found.");
} else {
  const swSource = fs.readFileSync(swPath, "utf8");
  const precacheUrls = new Set();
  for (const match of swSource.matchAll(/url:"([^"]+)"/g)) {
    precacheUrls.add(match[1]);
  }
  let precacheBytes = 0;
  for (const rel of precacheUrls) {
    const filePath = path.join(DIST_DIR, rel);
    if (fs.existsSync(filePath)) {
      precacheBytes += fs.statSync(filePath).size;
    }
  }
  const precacheMB = precacheBytes / (1024 * 1024);
  console.log(
    `Workbox precache (${precacheUrls.size} unique entries): ${precacheMB.toFixed(2)} MB raw (budget: <= ${MAX_PRECACHE_RAW_MB.toFixed(2)} MB)`,
  );
  if (precacheMB > MAX_PRECACHE_RAW_MB) {
    errors.push(
      `Workbox precache size ${precacheMB.toFixed(2)} MB exceeds budget of ${MAX_PRECACHE_RAW_MB.toFixed(2)} MB.`,
    );
  }
}

// 3. No legacy KaTeX .ttf or .woff fonts emitted
if (fs.existsSync(ASSETS_DIR)) {
  const legacyFonts = fs
    .readdirSync(ASSETS_DIR)
    .filter((file) => /^KaTeX_.*\.(?:ttf|woff)$/i.test(file));
  console.log(`Legacy KaTeX (.ttf/.woff) assets: ${legacyFonts.length} (budget: 0)`);
  if (legacyFonts.length > 0) {
    errors.push(
      `Found legacy KaTeX font files in dist/assets/: ${legacyFonts.slice(0, 5).join(", ")}`,
    );
  }
}

// 4. Security check: no main-thread new Function / AsyncFunction outside sandbox workers
const ALLOWED_WORKER_FILES = new Set([
  "src/core/sandbox/consoleWorker.ts",
  "src/features/scripts/engine/scriptWorker.ts",
]);
const evalHits = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "test") continue;
      walk(full);
    } else if (/\.(?:ts|tsx)$/.test(entry.name)) {
      const rel = path.relative(ROOT, full).replace(/\\/g, "/");
      if (ALLOWED_WORKER_FILES.has(rel)) continue;
      const content = fs.readFileSync(full, "utf8");
      if (/\bnew\s+Function\s*\(|\bAsyncFunction\b/.test(content)) {
        evalHits.push(rel);
      }
    }
  }
}
walk(SRC_DIR);
console.log(`Main-thread Function/AsyncFunction hits: ${evalHits.length} (budget: 0)`);
if (evalHits.length > 0) {
  errors.push(
    `Found disallowed main-thread dynamic code evaluation in: ${evalHits.join(", ")}`,
  );
}

if (errors.length > 0) {
  console.error("\nBundle & security budget check FAILED:");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("\nAll bundle & security budget checks passed.");
