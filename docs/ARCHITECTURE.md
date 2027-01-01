# 🏗️ Scripta System Architecture

## 1. Architectural Philosophy: Feature-First & One-Way Dependency Flow

Scripta follows a **Feature-First** architecture layered with **Application Coordinators**, **Command Bus**, **Declarative Registries**, and **Domain Persistence Repositories**:

```text
src/
├── app/                  # Application Shell, MenuBar, UI Store, Coordinators, Command Wiring
│   ├── commands/         # useAppCommands (registers handlers on core commandBus)
│   ├── coordinators/     # workspaceCoordinator, tabLifecycleCoordinator (cross-store orchestration)
│   ├── layout/           # MenuBar, modular menus/, DonateMenuItems
│   └── store/            # useUiStore (centralized modal & transient UI state)
├── core/                 # Cross-cutting infrastructure & pure domain contracts
│   ├── commands/         # Command definitions (registry), keybindingStore, commandBus
│   ├── constants/        # App metadata, limits, themes, icons
│   ├── languages/        # Declarative LANGUAGE_REGISTRY (OCP single source of truth)
│   ├── persistence/      # Repository interfaces (DIP) + IndexedDB adapters (idb/)
│   ├── platform/         # Platform ports (IFileSystemPort for Web/Desktop)
│   ├── sandbox/          # Isolated Web Worker console evaluator (shared across features)
│   ├── types/            # Shared domain types
│   └── utils/            # Encoding, crypto, file detection, print, backward-compat idb facade
├── features/
│   ├── domain-migration/ # Legacy domain transition notice, backup prompt, and toolbar shortcut
│   ├── editor/           # CodeMirror 6 (per-instance compartments), Toolbar, StatusBar, Search, Bookmarks
│   ├── file-system/      # File System Access API, file watcher, recent files
│   ├── preview/          # 12 lazy Preview Adapters (Markdown, Mermaid, LaTeX, CSV, JSON, HTML, CSS, SVG, Image, Console, Text, None)
│   ├── scripts/          # Web Worker automation engine & script/function manager
│   ├── settings/         # Preferences, Shortcut Mapper, themes, PWA updates, What's New, resource storage
│   ├── storage/          # Cloud Sync adapters (GitHub, Dropbox) & E2EE workspace sync
│   ├── tabs/             # Multi-tab & Tab Groups state (pure domain store + File I/O + Watcher)
│   └── workspace/        # Pure Workspace CRUD store & local folder sync
└── shared/               # Generic reusable UI primitives & imperative dialog host
```

---

## 2. Dependency Direction & Decoupling

```mermaid
flowchart TD
    UI["UI Layer (MenuBar, Toolbar, Modals, Editor, Preview)"] --> CB["Command Bus & useUiStore"]
    UI --> COORD["Application Coordinators (workspaceCoordinator, tabLifecycleCoordinator)"]
    CB --> COORD
    CB --> STORES["Domain Stores (useEditorStore, useWorkspaceStore, useScriptStore)"]
    COORD --> STORES
    COORD --> DIALOG["Dialog Confirmation Port (dialogStore)"]
    STORES --> REG["Registries (LANGUAGE_REGISTRY, PreviewAdapterRegistry)"]
    STORES --> REPO["Persistence Repositories (src/core/persistence/)"]
    REPO --> IDB["IndexedDB (TextEditorDB v9)"]
```

Key architectural invariants:
- **Zero circular dependency between `tabs` and `workspace`**: `sessionHelpers` notifies registered listeners on debounced auto-save; `workspaceCoordinator` subscribes from `src/app/` and orchestrates switching, creating, deleting, and moving tabs via public actions (`hydrateSession`, `extractTab`).
- **Unified Command Bus & UI Store**: `COMMANDS` defines metadata/default shortcuts; `commandBus` dispatches execution handlers; `useGlobalShortcuts` reads `COMMANDS` dynamically; `useUiStore` manages all modal visibility (no `window.dispatchEvent("open-*-modal")` events).
- **Single Source of Truth for Shortcuts**: Duplicate hardcoded shortcuts were removed from `CodeEditor.tsx` so `useKeybindingStore` governs every binding.
- **Open/Closed Language Registry**: Adding a language requires adding one `LanguageDescriptor` entry in `src/core/languages/languageRegistry.ts`.
- **Dependency Inversion for Persistence**: `src/core/persistence/types.ts` defines repository interfaces per domain (`ISessionRepository`, `ISettingsRepository`, `IWorkspaceRepository`, `IScriptRepository`, `IRecentFilesRepository`, `ICloudAuthRepository`, `IFolderHandleRepository`), backed by modular IndexedDB implementations under `src/core/persistence/idb/`.

---

## 3. Code Editing Engine & Split Editor Foundation (CodeMirror 6)

- Uses **per-instance `Compartment`s** stored inside component state (`language`, `theme`, `fontSize`, `wrapping`, `lineNumbers`, `whitespace`, `editable`).
- **Multi-Pane `EditorPaneRegistry` & `IEditorBridge`**: `src/features/editor/bridge/` decouples commands (`useEditorCommands`) from raw CodeMirror `EditorView` internals. `EditorViewContext` registers panes by `paneId` (`"primary"`, `"split-right"`, ...), tracks the focused pane on `focusin`, and keeps backward-compatible `viewRef`.
- Reusable `src/shared/components/CodeMirrorSurface.tsx` encapsulates lightweight embedded editors.
- Reacts automatically to OS theme changes when `theme === "system"` via `useSyncExternalStore`.
- Lazy-loads syntax grammars on demand from `LANGUAGE_REGISTRY`.
- Hooks into `EditorView.updateListener` to emit debounced document sync (300ms) and cursor metrics (`Ln`, `Col`, `Sel`).

---

## 4. Real-time File Viewing Engine (Live Preview)

- 12 lazy-loaded adapters registered in `src/features/preview/adapters/registry.ts`:
  - **Markdown** (`marked` + `DOMPurify`), **Mermaid** (`mermaid` v12 with pan/zoom/export), **LaTeX** (`katex` + `DOMPurify`), **CSV/TSV** (custom RFC-4180 parser + sortable/filterable DataTable + Rainbow CSV editor highlighting), **JSON** (tree/table/raw + diagnostics), **HTML/CSS**, **SVG**, **Image**, **Python Console** (Pyodide WASM with offline cache & retry recovery), **Text**, and **None**.
- Soft performance thresholds (`checkPreviewThreshold`) pause live split rendering for oversized files to keep typing smooth.

---

## 5. User Script Engine v2 & Sandbox Isolation

- Decoupled console execution lives in `src/core/sandbox/` (`consoleRunner.ts` + `consoleWorker.ts`), eliminating cross-feature coupling from `features/preview`.
- `src/features/scripts/` uses normalized **v2 schemas** (`UserScript`, `ScriptFolder`, persistent `order`, `pinned`, opt-in `permissions.network`) stored via `IScriptRepository` atomic batch transactions (`TextEditorDB` v9, with idempotent v1 → v2 migration).
- 40 built-in helpers live in a statically bundled, type-checked **Stdlib SDK** (`src/features/scripts/stdlib/`) exposed as `context.utils` (with `context.functions` backward-compat alias).
- `IScriptExecutionEngine` (`workerScriptEngine.ts` + `scriptWorker.ts`) runs scripts inside a short-lived Web Worker with transferable buffers, timeout termination, active `abort()`, global shadowing, and undoable `IEditorBridge` mutations (`replaceSelection`, `replaceContent`).
- See [User Scripts Guide](USER_SCRIPTS_GUIDE.md) for the full API reference and cookbook.

---

## 6. Build Artifacts, What's New & PWA Offline Caching (Workbox)

- Configured via `vite-plugin-pwa` using Workbox `generateSW`.
- Pre-caches core JavaScript chunks, web fonts, stylesheets, and SVG icons while keeping heavy runtimes and secondary modals out of the precache (`<= 325 KB gz` critical JS+CSS, `<= 2.00 MB` precache raw enforced by `scripts/check-bundle-budget.mjs`).
- Runtime caching strategies in `vite.config.ts`:
  - `CacheFirst`: `pyodide-cdn-cache` (30d), `ts-intellisense-cache` (90d), `mermaid-engine-cache` (30d), `latex-katex-cache` (30d), `codemirror-langs-cache` (30d), and `optional-assets-cache` (30d — secondary modals, character/emoticon data).
  - `NetworkFirst`: `whats-new-cache` (3s network timeout, 30d TTL) for `/data/WHATS_NEW.md`.
- `generateWhatsNewPlugin()` reads `CHANGELOG.md` once per Vite process (`scripts/generateWhatsNew.ts`), serves `/data/WHATS_NEW.md` from memory in dev, and emits `dist/data/WHATS_NEW.md` in production builds (`src/features/settings/services/whatsNewService.ts`).

---

## 7. Cloud Sync Engine, Auto-Sync & Encrypted Workspaces (Vault)

- **Pluggable Provider Registry (`src/features/storage/registry/`)**: `CloudProviderRegistry` registers `CloudProviderDescriptor` plugins (`dropbox`, `github`) with declared `capabilities`, typed `CloudStorageError` codes (`AUTH_EXPIRED`, `CONFLICT`, `RATE_LIMIT`, `NETWORK`, `PAYLOAD_TOO_LARGE`, `VAULT_LOCKED`), and generic OAuth callback routing with CSRF `state` verification.
- **Pure Sync Engine & Envelope v2 (`src/features/storage/engine/`)**:
  - Canonical fixed path `workspaces/{workspaceId}.scripta.json` enables native provider **CAS** (`Dropbox update: rev`, `GitHub sha`) and free provider version history.
  - Lightweight `workspaces/index.json` accelerates remote listing while `payloadMigrator.ts` maintains backward compatibility with legacy v1 raw/encrypted files.
  - **Write-before-delete** guarantees legacy files are removed only after canonical writes succeed.
  - **Local Safety Snapshots** (`STORES.LOCAL_SNAPSHOTS`, `TextEditorDB` v9, max 5 per workspace) are saved automatically before overwrite/restore operations.
- **4-Layer Auto-Sync Concurrency (`autoSyncScheduler.ts`, `syncConcurrency.ts`)**:
  - Reschedulable `setTimeout` (default `60s`, off by default), `SingleFlightCoordinator` coalescing, `revisionAtStart` + SHA-256 `contentHash` deduplication.
  - Cross-tab locking via `navigator.locks` (with `localStorage` lease fallback) + `BroadcastChannel("scripta-sync-events")`.
  - Pauses automatically on `offline`, hidden tab, locked vault, `409 Conflict`, or `AUTH_EXPIRED`; exponential backoff on `429`/`5xx`.
- **Encrypted Workspaces — Vault v2 (`src/features/workspace/security/`)**:
  - Two-tier **KEK + DEK** encryption (`PBKDF2-SHA256` 210,000 iterations wraps a random 256-bit `AES-GCM` DEK, plus optional one-time Recovery Key).
  - Unlocked DEKs live **exclusively in RAM** (`workspaceKeyring`, non-extractable `CryptoKey`) with idle auto-lock (default 15m) and cross-tab `BroadcastChannel("scripta-vault")` locking.
  - Zero-leak session guard prevents plaintext tabs of Encrypted Workspaces from ever entering `STORES.SESSION` (`tabs_session`).
