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
│   ├── editor/           # CodeMirror 6 (per-instance compartments), Toolbar, StatusBar, Search, Bookmarks
│   ├── file-system/      # File System Access API, file watcher, recent files
│   ├── preview/          # 12 lazy Preview Adapters (Markdown, Mermaid, LaTeX, CSV, JSON, HTML, CSS, SVG, Image, Console, Text, None)
│   ├── scripts/          # Web Worker automation engine & script/function manager
│   ├── settings/         # Preferences, Shortcut Mapper, themes, PWA updates, resource storage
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
    REPO --> IDB["IndexedDB (TextEditorDB v8)"]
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
  - **Markdown** (`marked` + `DOMPurify`), **Mermaid** (`mermaid` v12 with pan/zoom/export), **LaTeX** (`katex` + `DOMPurify`), **CSV/TSV** (custom RFC-4180 parser + decoration rules + merge view), **JSON** (tree/table/raw), **HTML/CSS**, **SVG**, **Image**, **Python Console** (Pyodide WASM with offline cache & retry recovery), **Text**, and **None**.
- Soft performance thresholds (`checkPreviewThreshold`) pause live split rendering for oversized files to keep typing smooth.

---

## 5. User Script Engine v2 & Sandbox Isolation

- Decoupled console execution lives in `src/core/sandbox/` (`consoleRunner.ts` + `consoleWorker.ts`), eliminating cross-feature coupling from `features/preview`.
- `src/features/scripts/` uses normalized **v2 schemas** (`UserScript`, `ScriptFolder`, persistent `order`, `pinned`, opt-in `permissions.network`) stored via `IScriptRepository` atomic batch transactions (`TextEditorDB` v8, with idempotent v1 → v2 migration).
- 18 built-in helpers live in a statically bundled, type-checked **Stdlib SDK** (`src/features/scripts/stdlib/`) exposed as `context.utils` (with `context.functions` backward-compat alias).
- `IScriptExecutionEngine` (`workerScriptEngine.ts` + `scriptWorker.ts`) runs scripts inside a short-lived Web Worker with transferable buffers, timeout termination, active `abort()`, global shadowing, and undoable `IEditorBridge` mutations (`replaceSelection`, `replaceContent`).
- See [User Scripts Guide](USER_SCRIPTS_GUIDE.md) for the full API reference and cookbook.

---

## 6. PWA & Offline Caching Strategy (Workbox)

- Configured via `vite-plugin-pwa` using Workbox `generateSW`.
- Pre-caches core JavaScript chunks, web fonts, stylesheets, and SVG icons.
- Runtime `CacheFirst` caching (30 days) for Pyodide WASM assets from jsDelivr.
