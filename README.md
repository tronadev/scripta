<div align="center">

  <img src="public/icon.svg" alt="Scripta Logo" width="84" height="84" />

# Scripta

**The Modern Hybrid Text Editor for the Web**

[![Version](https://img.shields.io/badge/version-1.4.0-10b981.svg?style=for-the-badge&logo=semver&logoColor=white)](package.json)
[![License](https://img.shields.io/badge/license-Apache--2.0-3b82f6.svg?style=for-the-badge&logo=apache&logoColor=white)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6.svg?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19.2-61dafb.svg?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646cff.svg?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![PWA](https://img.shields.io/badge/PWA-Ready-f59e0b.svg?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

  <p align="center">
    <a href="https://scripta.tronadev.com"><b>🌐 Launch App (scripta.tronadev.com)</b></a> •
    <a href="https://www.tronadev.com/apps/scripta">Product Page</a> •
    <a href="#-key-features">Key Features</a> •
    <a href="#-screenshots">Screenshots</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-documentation">Documentation</a>
  </p>

  <p align="center">
    <img src="https://cdn.tronadev.com/apps/scripta/banner.webp" alt="Scripta v1.4.0 Banner" width="880" style="max-width: 100%; border-radius: 12px; box-shadow: 0 12px 36px rgba(0,0,0,0.4);" />
  </p>

</div>

---

## 🌟 Overview

**Scripta** is a high-performance, privacy-first web text & code editor inspired by the raw speed and utility of classic desktop tools, elevated by modern web capabilities. It merges zero-latency typing powered by **CodeMirror 6**, multi-format **Live Previews** (Markdown, Mermaid, SVG, HTML, Math, Python via Pyodide), native **File System Access API** disk integration, and local client-side state persistence.

Whether you need a quick notepad, an offline markdown notebook, a diagram designer, or a powerful script runner, Scripta delivers instantaneous startup with zero telemetry.

---

## ✨ Key Features

### 📑 Advanced Multi-Tab & Workspace System

- **Side-by-Side Split Editor**: Edit two documents simultaneously side-by-side with quick pane swapping, independent tab selection, and a collapsible resize divider.
- **Tab Management & Tab Groups**: Pin (`Ctrl+Alt+P`), Lock (`Read-Only`), Rename (`File → Rename...` or inside **Tab Information** `Alt+Shift+I`), middle-click to close unpinned tabs, wrap horizontal tabs across multiple rows, resize vertical tab bars, and organize tabs into color-coded collapsible **Tab Groups**.
- **Sample Files & Welcome Showcase**: Brand-new sessions open both `welcome.md` and `showcase.md`. Open starter samples for supported languages from **Help → Sample Files**, view release notes via **Help → What's New** (read-only tab auto-opened on upgrade), or hold / right-click the **`+`** button.
- **Multi-Workspace, Vault Lock & Folder Sync**: Group contexts into isolated named workspaces, protect sensitive workspaces with zero-knowledge **AES-256-GCM Encrypted Vaults** and recovery keys, or link/export workspaces via local folders and ZIP archives.
- **Cloud Sync v2 & 3-Way Conflict Resolver**: Sync workspaces via **GitHub** (PAT) or **Dropbox** (OAuth PKCE) with opt-in periodic auto-sync, local safety snapshots with undo, and a per-file diff & conflict resolution modal.
- **Crash Recovery & Auto-Save**: Seamless session persistence powered by IndexedDB. Never lose uncommitted work on refresh or browser close.
- **Reopen Closed Files**: Quickly recover closed tabs with `Alt + Shift + T`.

### ⚡ Native Disk File I/O

- **File System Access API**: Open, edit, and save directly to your physical hard drive with `Ctrl + S` without file upload/download prompts.
- **Cross-Browser Fallback**: Automatic graceful degradation via Blob downloads and `<input type="file">` for unsupported browsers.
- **External Change Detection**: Live filesystem watchers alert you when opened files are modified by external applications.

### 🔖 Line Bookmarks & Dual-Mode Find / Insert Tools

- **Gutter Marker & Direct Click**: Toggle bookmarks directly by clicking on the dedicated editor gutter or pressing `Ctrl + F2`.
- **Wrap-Around Navigation**: Traverse through code marks using `F2` (Next) and `Shift + F2` (Previous).
- **Dual-Mode Find & Replace**: Use either the full dialog or a compact in-editor search bar with live match highlights.
- **Insert Character & Emoticon Picker**: Search and insert special Unicode characters (`Alt+I`) or Japanese kaomoji & ASCII emoticons (`Alt+E`) with favorites and recents.

### 🎯 Hybrid Drag & Drop

- Drag files from your OS into the workspace with intuitive drop zones:
  - **Tab Bar / Top Chrome**: Opens files directly as new tabs without covering the editor.
  - **Editor Overlay (Left / Right Zones)**: Choose between **Open as New Tab(s)** and **Append to Current File**, with compact edge pills for single-screen setups and lock guards for read-only tabs.

### 📊 Real-Time Interactive Live Previews

- **Markdown & GitHub Flavored Tables**: Formatted preview with GitHub-style alert icons, KaTeX math, interactive `tree` blocks, image lightbox, outline navigation, and 2-way scroll sync.
- **Mermaid.js Diagrams**: Interactive flowcharts, sequence, Gantt, ER, class diagrams with touch drag-to-pan, pinch-to-zoom, mouse-wheel zoom, and vector SVG/PNG export.
- **LaTeX & Math (KaTeX)**: Full `.tex` document support with autocomplete, diagnostics, numbering, and live preview.
- **CSV / JSON DataTable & Diagnostics**: Rainbow CSV editor highlighting, sortable/filterable grid preview, interactive JSON tree search, inline diagnostics, and JSONPath tooltips.
- **HTML, CSS & Inline Color Swatches**: Interactive sandboxed iframe, tab-group CSS/HTML live linking, and inline color pickers for CSS, HTML, and SVG.
- **Python WASM (Pyodide)**: Run Python scripts directly in-browser using WebAssembly with offline caching.
- **Vector SVG & Image Viewer**: Inspect raw vector SVGs with element inspector & export options, or preview `.png`, `.jpg`, `.webp`, `.gif` with zoom & pan.
- **Multi-Page WYSIWYG Print**: Print Markdown, LaTeX, Mermaid, images, CSS sandboxes, and full filtered CSV/JSON datasets cleanly in light-mode print tokens.

### ⚙️ Script Automation v2 & Adaptive Mobile UI

- **Client-Side Script Engine v2**: Write JavaScript automation scripts in a 2-column editor with folders, drag-and-drop ordering, live dry-run testing, 40+ built-in helpers, smart autocomplete, and isolated Web Worker execution.
- **Adaptive Desktop & Mobile Workbench**: Seamless mobile app bar, dual swipeable drawers, touch bottom sheets, drill-down menus, and customizable **UI Scale (85%–150%)**.

### 🎨 Themes & Modern Ergonomics

- **Curated Themes**: Catppuccin Mocha slate, Pure Dark, Elegant Light, and automatic OS system matching.
- **Encoding Mastery**: Support for UTF-8, UTF-16LE, Windows-1252, Shift-JIS, GBK, Big5, and automatic line ending conversion (`CRLF` $\leftrightarrow$ `LF`).
- **Comprehensive Status Bar**: Real-time cursor coordinates (`Ln`, `Col`, `Sel`), document metrics (`Lines`, `Length`, `Size`), encoding, and active grammar.
- **PWA & Offline Ready**: Installable to desktop/mobile with full offline capabilities through Workbox service workers, plus a **Resources & Storage** tab in Preferences to inspect and clear cached runtimes (Python, LaTeX, etc.).

---

## 📸 Screenshots

| Split Editor & Live Previews | Side-by-Side Split Editor |
| :---: | :---: |
| ![Split Editor & Live Previews](https://cdn.tronadev.com/apps/scripta/split-editor-preview.webp) | ![Side-by-Side Split Editor](https://cdn.tronadev.com/apps/scripta/side-by-side-editor.webp) |

| Encrypted Vault & Cloud Sync v2 | Hybrid Drag & Drop |
| :---: | :---: |
| ![Encrypted Vault & Cloud Sync v2](https://cdn.tronadev.com/apps/scripta/vault-cloud-sync.webp) | ![Hybrid Drag & Drop](https://cdn.tronadev.com/apps/scripta/dual-zone-drop.webp) |

| User Scripts v2 & Live Test Run | Emoticon Picker & Insert Tools |
| :---: | :---: |
| ![User Scripts v2 & Live Test Run](https://cdn.tronadev.com/apps/scripta/user-scripts-v2.webp) | ![Emoticon Picker & Insert Tools](https://cdn.tronadev.com/apps/scripta/emoticon-picker.webp) |

| Find & Replace | Line Bookmarks & Navigation |
| :---: | :---: |
| ![Find & Replace](https://cdn.tronadev.com/apps/scripta/find-replace.webp) | ![Line Bookmarks & Navigation](https://cdn.tronadev.com/apps/scripta/bookmarks-menu.webp) |

| Interactive Shortcut Mapper | Preferences & Personalization |
| :---: | :---: |
| ![Interactive Shortcut Mapper](https://cdn.tronadev.com/apps/scripta/shortcut-mapper.webp) | ![Preferences & Personalization](https://cdn.tronadev.com/apps/scripta/preferences-dialog.webp) |

---

## ⌨️ Popular Keyboard Shortcuts

| Shortcut              | Action                           |
| :-------------------- | :------------------------------- |
| `Alt + N`             | Create a new tab                 |
| `Ctrl + O`            | Open file from disk              |
| `Ctrl + S`            | Save file directly to disk       |
| `Ctrl + Shift + S`    | Save As...                       |
| `Alt + Shift + T`     | Reopen last closed tab           |
| `Alt + W`             | Close active tab                 |
| `Ctrl + F` / `Ctrl + H` | Find & Replace dialog / compact bar |
| `Ctrl + G`            | Go to Line / Offset                  |
| `Alt + I`             | Insert Character picker              |
| `Alt + E`             | Insert Emoticon picker               |
| `Alt + Shift + I`     | Tab Information & inline rename      |
| `Ctrl + F2`           | Toggle bookmark on current line      |
| `F2` / `Shift + F2`   | Jump to Next / Previous bookmark |
| `Alt + D`             | Duplicate current line           |
| `Alt + Shift + L`     | Delete line                      |
| `Alt + ↑` / `Alt + ↓` | Move line up / down              |
| `Alt + /`             | Toggle comment                   |

---

## 🛠️ Tech Stack

- **Framework**: [React 19](https://react.dev/) + [Vite 8](https://vitejs.dev/) + [TypeScript 6.0](https://www.typescriptlang.org/) (Strict mode, `verbatimModuleSyntax`)
- **Editor Engine**: [CodeMirror 6](https://codemirror.net/) (Dynamic Compartments for theme, font size, language & syntax highlighting)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) + Semantic CSS Custom Properties
- **State Management**: [Zustand](https://github.com/pmndrs/zustand)
- **Persistence & Packaging**: [idb](https://github.com/jakearchibald/idb) (IndexedDB) + [fflate](https://github.com/101arrowz/fflate) (ZIP export/import)
- **Drag & Drop**: [dnd-kit](https://dndkit.com/)
- **Document Engines**: [Marked](https://marked.js.org/) + [Mermaid](https://mermaid.js.org/) + [KaTeX](https://katex.org/) + [DOMPurify](https://github.com/cure53/DOMPurify) + [Pyodide](https://pyodide.org/)
- **Security & Isolation**: Web Crypto API (`AES-256-GCM`) + sandboxed Web Workers
- **Icons**: [Lucide React](https://lucide.dev/)
- **PWA Runtime**: [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) + Workbox

---

## 🚀 Getting Started

### Prerequisites

- **Node.js**: `v22.12+` or higher (`Node 24` recommended)
- **Package Manager**: `pnpm >= 10.x` (`pnpm 12` used)

### Installation

```bash
# 1. Clone repository
git clone https://github.com/tronadev/scripta.git
cd scripta

# 2. Install dependencies
pnpm install

# 3. Start local development server
pnpm dev
```

The application will be running at `http://localhost:5173/`.

### Building & Production Checks

```bash
# Run unit tests
pnpm test

# Run strict linter checks
pnpm lint

# Compile TypeScript and create production PWA bundle
pnpm build

# Verify bundle size, precache, and security budgets (run after build)
pnpm budget

# Run end-to-end tests (Playwright)
pnpm test:e2e

# Preview production build locally
pnpm preview
```

---

## 📖 Architecture & Documentation

For in-depth architectural guides and developer notes:

- 🏛️ [System Architecture](docs/ARCHITECTURE.md) - Internal design, state flow, and CodeMirror extension compartments.
- 🎨 [Design System](docs/DESIGN_SYSTEM.md) - Unified Web App Design Language, surface hierarchy, semantic tokens, and state patterns.
- ⚡ [Performance & UX Standards](docs/PERFORMANCE_UX_GUIDE.md) - Code-splitting, lazy loading, preview thresholds, and PWA caching rules.
- 💡 [Features & User Guide](docs/FEATURES_USER_GUIDE.md) - Deep dive into all editor capabilities and shortcuts.
- ⚙️ [User Scripts Guide](docs/USER_SCRIPTS_GUIDE.md) - Script authoring, Context API, built-in `context.utils` stdlib, permissions, and v2 JSON schema.
- 🛠️ [Development & Extension Guide](docs/DEVELOPMENT_GUIDE.md) - Guide on adding new preview adapters and language support.
- ☁️ [Deployment Guide](docs/DEPLOYMENT_CLOUDFLARE.md) - Production deployment setup on Cloudflare Pages / Vercel.
- 📋 [Changelog](CHANGELOG.md) - Full user-facing release history (also powers **Help → What's New**).

---

## 🤝 Contributing & Guidelines

Contributions are welcome! Please make sure to check [AGENTS.md](AGENTS.md) for architectural rules, coding standards, and commit message conventions before submitting PRs.

```bash
git checkout -b feat/your-feature-name
# Commit with conventional commit format: feat: <description>
git commit -m "feat(editor): add cool new capability"
```

---

## 💖 Support the Project

If you find Scripta useful, consider starring the repository ⭐ or supporting continued development:

- ☕ [Buy Me A Coffee](https://buymeacoffee.com/trongajtt)
- 💖 [GitHub Sponsors](https://github.com/sponsors/tronadev)
- 🌐 [Author Website & Donate](https://www.tronadev.com/donate)

---

## 📄 License
 
Distributed under the **Apache License 2.0**. See [`LICENSE`](LICENSE) for more information.
 
<div align="center">
  <sub>Crafted with ❤️ by <a href="https://github.com/tronadev">TronaDev</a> and contributors.</sub>
</div>
