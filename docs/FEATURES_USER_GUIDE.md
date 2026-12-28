# 📖 Features & User Guide

Scripta marries lightning speed and ergonomics with an interactive **Live File Viewer** for modern developer workflows.

---

## ⌨️ Standard Keyboard Shortcuts

| Shortcut              | Function        | Description                                                 |
| --------------------- | --------------- | ----------------------------------------------------------- |
| **Ctrl + N**          | New Tab         | Creates a new in-memory document (`new n`)                  |
| **Ctrl + O**          | Open File       | Invokes the native file picker to open files from disk      |
| **Ctrl + S**          | Save File       | Writes directly to disk (or triggers Save As for new files) |
| **Ctrl + W**          | Close Tab       | Closes the active file tab                                  |
| **Ctrl + F**          | Find & Replace  | Opens floating Find & Replace dialog with Regex support     |
| **Tab / Shift + Tab** | Indent / Dedent | Code indentation using standard 2-space tab width           |

---

## 🎛️ User Interface Overview

### 1. Classic Desktop Menu Bar

- **File**: New, Open, Save, Save As, Close All.
- **Edit**: Find & Replace dialog.
- **View**: Toggle Split / Editor Only / Preview Only views, Switch Themes.
- **Syntax**: Manually re-assign language syntax (Markdown, TS, JS, HTML, CSS, JSON, Python, SVG, Mermaid, LaTeX, Plaintext).
- **Scripts**: Run pinned/folder-organized User Scripts (1-click for 0-input scripts) or open **Script Manager...**.
- **Help**: About and application information.

### 2. Classic Quick-Action Toolbar

- Single-click action buttons: New, Open, Save, Save As, Search, Zoom In, Zoom Out.
- **Workspace Layout Switcher**:
  - `Editor`: Focused single-pane code editing.
  - `Split`: Side-by-side editor and live preview with draggable resize handle.
  - `Preview`: Full-width rendering of Markdown, Mermaid, SVG, or Images.
- **Theme Switcher**: Cycle between Dark (Catppuccin Mocha), Light, and System modes.

### 3. Multi-tab System

- **Unsaved Indicator**: Pulsing red dot next to tab title indicating pending modifications (`isModified`).
- **Tab Close**: Fast `x` button per tab.
- **Tab Creation**: Quick `+` button or double-clicking the empty tab bar area.
- **Context Actions**: Right-click to close other tabs (`Close Others`).

### 4. Status Bar Metrics

- **Cursor Metrics**: Real-time `Ln : x  Col : y  Sel : z` (selected character count).
- **Document Size**: `Lines : n  Length : m  Size : KB/MB`.
- **Save Status**: `Saved` (green) or `Modified` (red).
- **Line Endings**: `Windows (CRLF)` vs `Unix (LF)`.
- **Character Encoding**: `UTF-8`.
- **Active Syntax**: `MARKDOWN`, `TYPESCRIPT`, etc.

### 5. Seamless Drag & Drop

- Drag single or multiple files from your desktop or file manager into the window.
- Automatically creates dedicated tabs for code, markdown, diagrams, and image files.

### 6. User Scripts & Automation (v2)

- Write self-contained JavaScript automation scripts in a 2-column editor with live dry-run testing, folders, persistent drag-and-drop ordering, pinned quick-run items, undoable `replaceSelection`/`replaceCurrentTab` actions, and 18 built-in `context.utils` helpers.
- See the full [User Scripts Guide](USER_SCRIPTS_GUIDE.md) for Context API docs, security permissions, and examples.

### 7. Cloud Sync, Auto-Sync & Encrypted Workspaces (Vault)

- **Cloud Providers**: Connect **Dropbox** (OAuth 2.0 PKCE App Folder) or **GitHub** (Personal Access Token + repository/branch) via **Cloud Sync & Backup (`Alt+Shift+C`)**.
- **Periodic Auto-Sync**: Opt-in background sync (default off; `30s / 60s / 120s / 300s`, recommended `60s`) that only pushes when edits exist, pauses safely on offline/conflicts/locked vaults, and coordinates across open browser tabs.
- **Conflict Protection & Local Snapshots**: Edits from multiple devices never silently overwrite each other. When a conflict occurs, choose **Pull Cloud Version** or **Force Push Local**; a local safety snapshot (up to 5 per workspace) is saved automatically so you can **Undo** restores.
- **Encrypted Workspaces (Vault)**:
  - Enable Zero-Knowledge AES-256-GCM encryption from **Workspace Information → Encryption (Vault)**.
  - Save the one-time **Recovery Key** displayed after enabling encryption—if you lose both Master Password and Recovery Key, data cannot be recovered.
  - Unlock once per session to edit and auto-sync seamlessly; workspaces auto-lock after inactivity (default `15 min`, configurable) or immediately via **Lock** in the Status Bar / Workspace menu.
