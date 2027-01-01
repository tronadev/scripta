# 📖 Features & User Guide

Scripta marries lightning speed and ergonomics with an interactive **Live File Viewer** for modern developer workflows.

---

## ⌨️ Standard Keyboard Shortcuts

| Shortcut              | Function        | Description                                                 |
| --------------------- | --------------- | ----------------------------------------------------------- |
| **Alt + N**           | New Tab         | Creates a new in-memory document (`new n`)                  |
| **Ctrl + O**          | Open File       | Invokes the native file picker to open files from disk      |
| **Ctrl + S**          | Save File       | Writes directly to disk (or triggers Save As for new files) |
| **Alt + W**           | Close Tab       | Closes the active file tab                                  |
| **Alt + Shift + T**   | Reopen Closed   | Restores the most recently closed tab                       |
| **Ctrl + F**          | Find & Replace  | Opens Find & Replace (dialog or compact bar mode)           |
| **Ctrl + G**          | Go To           | Jump to a line, character offset, or bookmarked line        |
| **Ctrl + F2**         | Toggle Bookmark | Add or remove a bookmark on the current line                |
| **Alt + I**           | Insert Char     | Opens the Insert Character picker for Unicode symbols       |
| **Alt + E**           | Insert Emoticon | Opens the Emoticon picker (kaomoji & ASCII faces)           |
| **Alt + Shift + I**   | Tab Info        | Opens Tab Information with details and inline rename        |
| **Alt + Shift + W**   | Workspace Info  | Opens Workspace Information & Vault settings                |
| **Alt + Shift + C**   | Cloud Sync      | Opens Cloud Sync & Backup modal                             |
| **Tab / Shift + Tab** | Indent / Dedent | Code indentation using standard 2-space tab width           |

---

## 🎛️ User Interface Overview

### 1. Classic Desktop Menu Bar

- **File**: New, Open, Save, Save As, Rename, Workspace actions, Export/Import ZIP, Close All.
- **Edit**: Undo/Redo, Find & Replace, Line & Blank Operations, Case Conversion, Insert Character / Emoticon.
- **View**: Panel Layout (Split Editor & Preview, Editor Only, Preview Only, **Split Editor Side by Side**), Show/Hide, Appearance, Code Folding, Zoom, Full Screen.
- **Encoding**: Reopen or convert files between UTF-8, UTF-16, Windows-1252, ISO-8859-1, and more.
- **Syntax**: Manually re-assign language syntax (Markdown, LaTeX, TS, JS, HTML, CSS, JSON, CSV, Python, SVG, Mermaid, Plaintext).
- **Scripts**: Run pinned/folder-organized User Scripts (1-click for 0-input scripts) or open **Script Manager...**.
- **Settings**: Preferences, Shortcut Mapper, UI Scale (85%–150%), Storage & offline resources.
- **Help**: Welcome Guide, Sample Files, Install App, Check for Updates, **What's New**, View Changelog, About.
  - **What's New** opens the current release notes (`WHATS_NEW.md`) as a read-only Markdown tab and opens automatically at the first unpinned slot after an app upgrade (disabled while the active workspace vault is locked).

### 2. Adaptive Mobile Workbench

On narrow screens, Scripta switches automatically to a mobile-first layout:
- **Mobile App Bar** with long-press tab rename, Chrome-style tab counter, and workspace/sync status badge.
- **Left Drawer** for drill-down menus (File, Edit, View, Syntax, Scripts, Settings, Help).
- **Right Drawer** for vertical tab management and workspace switching.
- **Bottom Sheets** with swipe-to-dismiss gestures for menus, bookmarks, sample files, and preview options.

### 3. Multi-Tab System & Flexible Tab Bar

- **Unsaved Indicator**: Pulsing dot indicating pending modifications.
- **Quick Close**: Click `x` or **middle-click** any unpinned tab to close it.
- **Stacked Horizontal Tabs**: Drag the bottom edge of the top tab bar to wrap tabs across multiple rows (capped to a comfortable max height).
- **Resizable Vertical Tabs**: When positioned left or right, drag the border to adjust tab bar width.
- **Tab Groups**: Organize tabs into color-coded collapsible groups; linked CSS/HTML tabs in the same group preview together automatically.
- **Tab Information (`Alt + Shift + I`)**: Accessible from the tab right-click menu to inspect metadata, bookmarks, and rename tabs inline.

### 4. Side-by-Side Split Editor

Open **View → Panel Layout → Split Editor (Side by Side)** to edit two files at once, choose any open tab in Pane 2, swap panes, and drag the collapsible 1px divider to resize.

### 5. Dual-Mode Find & Replace & Insert Tools

- Switch between the full **Find & Replace** dialog and a compact in-editor search bar with live match highlights in **Settings → Preferences**.
- Use the **Insert** toolbar menu (or `Alt + I` / `Alt + E`) to browse special Unicode characters, HTML entities, kaomoji, and ASCII emoticons with favorites and recents.

### 6. Hybrid Drag & Drop

- **Drop on Tab Bar / Top Chrome**: Immediately opens dropped files as new tabs without covering the editor.
- **Drop on Editor**: Opens a two-zone overlay (**Open as New Tab(s)** on the left, **Append to Current File** on the right) with compact top/bottom edge labels for single-screen users. Locked, image, or preview-only tabs automatically restrict drops to opening new tabs.

### 7. Status Bar Metrics

- **Cursor & Document Metrics**: Real-time `Ln`, `Col`, `Sel`, `Lines`, `Length`, and encoded `Size`.
- **Save & Sync Status**: Live local auto-save, cloud sync, and conflict indicators (with compact spacing on mobile where line ending labels are hidden).
- **Line Endings & Encoding**: `Windows (CRLF)` / `Unix (LF)` and active encoding (`UTF-8`, etc.).
- **Active Syntax**: `MARKDOWN`, `TYPESCRIPT`, etc.

### 8. User Scripts & Automation (v2)

- Write self-contained JavaScript automation scripts in a 2-column editor with live dry-run testing, folders, persistent drag-and-drop ordering, pinned quick-run items, undoable `replaceSelection`/`replaceCurrentTab` actions, and 40+ built-in `context.utils` helpers.
- See the full [User Scripts Guide](USER_SCRIPTS_GUIDE.md) for Context API docs, security permissions, and examples.

### 9. Cloud Sync v2, 3-Way Conflict Resolver & Encrypted Workspaces (Vault)

- **Cloud Providers**: Connect **Dropbox** (OAuth 2.0 PKCE App Folder) or **GitHub** (Personal Access Token + repository/branch) via **Cloud Sync & Backup (`Alt+Shift+C`)**.
- **Periodic Auto-Sync**: Opt-in background sync (`30s / 60s / 120s / 300s`) that only pushes when edits exist, pauses safely on offline/conflicts/locked vaults, and coordinates across open browser tabs.
- **3-Way Conflict Resolver & Snapshots**: Edits from multiple devices never silently overwrite each other. When a conflict occurs, status badges and the status bar update immediately across reloads. Open the **Resolve Conflicts** modal to inspect line diffs and choose **Local**, **Remote**, **Clone**, or **Delete** per file—or use **Pull Cloud Version** / **Force Push Local**. Automatic local safety snapshots (up to 5 per workspace) let you undo restores.
- **Encrypted Workspaces (Vault)**:
  - Enable Zero-Knowledge AES-256-GCM encryption from **Workspace Information → Encryption (Vault)**.
  - Save the one-time **Recovery Key** displayed after enabling encryption—if you lose both Master Password and Recovery Key, data cannot be recovered.
  - Unlock once per session to edit and auto-sync seamlessly; workspaces auto-lock after inactivity (default `15 min`, configurable) or immediately via **Lock** in the Status Bar / Workspace menu.
