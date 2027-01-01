# Changelog

All notable user-facing changes to **Scripta** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.0] - 2027-01-01

> Note: Internal `1.3.0` work has been rolled into this release because of the size of the update.

### Added

- **Side-by-Side Split Editor:** Open two documents next to each other inside the editor, edit independently, swap panes, pick any open tab for the second pane, and drag the divider to resize.
- **Mobile & Adaptive Workbench:** Enjoy a dedicated mobile app bar, swipeable left and right drawers, touch-friendly bottom sheets, drill-down menus, and long-press tab renaming on small screens.
- **Encrypted Workspaces (Vault):** Protect sensitive workspaces with password-based encryption, a one-time recovery key, automatic inactivity lock, and instant manual locking from the status bar or workspace menu.
- **Automatic Cloud Sync & Conflict Resolver:** Enable optional background sync with Dropbox or GitHub on a custom interval, plus automatic local safety snapshots with undo before overwrites. When edits conflict across devices, resolve them file by file using side-by-side diffs and keep, overwrite, clone, or delete choices.
- **User Scripts v2:** Organize automation scripts into folders with drag-and-drop reordering, build scripts in a two-column editor with live test runs, use 40+ built-in helper tools, undo script edits cleanly, and get smart code suggestions while writing.
- **Emoticon Picker:** Browse, search, favorite, and insert kaomoji and ASCII text faces directly beside the **Insert Character** picker (`Alt+E`), also accessible from the new **Insert** toolbar menu.
- **Compact Find & Replace Bar:** Switch between the classic dialog and a streamlined in-editor search bar with live match highlights across the document.
- **Rich Markdown Previews:** Render GitHub-style alert callouts with icons, inline and block math equations, interactive collapsible file-tree blocks, image lightboxes, document outlines, and two-way scroll sync between editor and preview.
- **Smarter Editing & Syntax Tools:** Added Rainbow CSV column highlighting with cell tooltips, JSON diagnostics and path hints, interactive JSON tree search, inline color swatches with a picker for CSS/HTML/SVG, context-aware autocomplete for Markdown, Mermaid, LaTeX, and SVG, and optional offline TypeScript suggestions for scripts.
- **Flexible Tab Bar & Tab Info:** Wrap horizontal tabs across multiple rows by dragging the tab bar edge, resize vertical tab bars within a comfortable width range, close unpinned tabs with middle-click, and open **Tab Information** (`Alt+Shift+I`) from the tab context menu to view details or rename a tab inline.
- **Hybrid Drag & Drop:** Drop files onto the tab bar or toolbar to open them immediately as new tabs without covering your document, or drop onto the editor to choose between opening as a new tab and inserting at the cursor—complete with top and bottom edge labels for single-screen setups and lock protection for read-only tabs.
- **UI Scale & Expanded Preferences:** Scale the entire interface between 85% and 150%, toggle colorful or monochrome menu icons, and customize Markdown, Mermaid, CSV/Tables, JSON Tree, and Autocomplete settings from a reorganized Preferences dialog.
- **Encoding Reopen & Conversion:** Safely reopen or convert files between character encodings (such as UTF-8, UTF-16, Windows-1252, and ISO-8859-1) with accurate encoded byte sizes and protection against unintended data loss.
- **Workspace ZIP & Safe Backups:** Export and import workspaces as ZIP archives with full metadata restoration and vault lock safety checks.
- **What's New Release Notes:** View the current version's release notes anytime from **Help → What's New** as a read-only Markdown tab, opened automatically at the front after app upgrades.
- **Domain Migration Notice:** Visitors on the legacy domain now receive a guided notice and quick toolbar shortcut to back up their workspaces and move smoothly to `scripta.tronadev.com`.
- **Tab-Group Live Linking:** Preview CSS tabs linked together with sibling HTML tabs inside the same tab group.

### Changed

- **Reimagined Menus & Toolbar:** Renamed the **Language** menu to **Syntax** with language icons, grouped workspace, sync, and lock controls together, added an install shortcut when the app is installable, and made option checkboxes keep menus open for faster multi-toggle adjustments.
- **Starter Welcome & Showcase Docs:** Brand-new sessions now open both a refreshed `welcome.md` guide and a comprehensive `showcase.md` Markdown showcase.
- **Cleaner Mobile Status Bar & Resizers:** Hid the line ending label on narrow mobile screens to free up space and slimmed split-pane dividers into a subtle line when not dragging.
- **Upgraded Insert Character Picker:** Added HTML entity previews, smarter filtering, skeleton loading states, and refined contrast in both Dark and Light themes.
- **Better Performance & Offline Caching:** Sped up initial startup by self-hosting fonts, loading large previews and dialogs only when needed, and keeping optional offline assets manageable in **Settings → Storage**.
- **Consistent Theme & Dialog Polish:** Refined visual contrast, keyboard shortcut hints, collapsible animation smoothness, and confirmation dialogs across Preferences, Shortcut Mapper, Go To, About, Update, and Cloud Sync screens.
- **Updated Brand & Domain:** Scripta is now maintained under TronaDev at `scripta.tronadev.com`.
- **Refreshed App Icon:** Simplified and rounded the Scripta icon with symmetric binder rings, centered composition (fixing the slight left offset in PWA/favicons), and a crisp centered pencil.

### Fixed

- **Multi-Page Preview Printing & Full-Dataset Table/JSON Print:** Fixed long previews being clipped to a single page (`1 of 1`) when printing, restored crisp light-mode colors for inline code, alerts, syntax highlights, KaTeX, and Mermaid diagrams when printing from Dark Mode (auto-switching `auto` Mermaid diagrams to Light and preserving a readable dark card for explicit `dark` diagrams), prevented code line clipping and deformed checkboxes/icons, set the suggested PDF title to the active tab name, reset zoom transforms for printed images, fixed CSS preview iframe printing (`allow-modals`), and added full-dataset printing (all filtered & sorted rows with repeating headers, plus full light-themed JSON output) for CSV and JSON previews.
- **Non-Secure HTTP Support:** Fixed workspace and tab creation failing when running Scripta over plain `http://` addresses without HTTPS.
- **Language Detection Accuracy:** Fixed Markdown documents containing inline SVG snippets being misclassified as SVG files.
- **Mermaid Theme Updates:** Fixed Mermaid diagrams not refreshing immediately when switching between Light, Dark, or System themes.
- **Bookmark Gutter Alignment:** Fixed vertical alignment of bookmark icons inside the editor gutter.
- **Light Mode Preview Contrast:** Fixed readability and contrast issues inside Markdown previews when using the Light theme.
- **Modal Scroll & Shortcut Isolation:** Prevented background page scrolling and unintended global shortcuts while modal dialogs are open.

### Removed

- **Embedded CSV Decoration Rules:** Removed custom CSV decoration and auto-merge metadata from CSV previews in favor of built-in Rainbow CSV highlighting and streamlined table styling.

### Security

- **Isolated Script Execution:** Moved all user script and interactive console evaluation strictly inside sandboxed background workers with guarded network and dialog permissions.
- **Zero-Leak Locked Vault Sessions:** Prevented unencrypted tab contents and cached file buffers from persisting while an Encrypted Workspace is locked.

## [1.2.0] - 2026-11-25

### Added

- **LaTeX Document Support**: Open, edit, and preview `.tex` / LaTeX documents directly in the live preview pane.
- **Collapsible Tab Groups**: Organize open tabs into color-coded, collapsible groups from the tab right-click menu or by dragging tabs into a group; groups are preserved across sessions and workspaces.
- **Sample Files**: Quickly open starter sample files for supported languages from **Help → Sample Files** or by holding / right-clicking the **`+`** (New Tab) button.
- **Resources & Storage Management**: View and clear cached offline resources (such as Python and LaTeX runtime assets) directly inside **Settings → Preferences**.
- **Rename in File Menu**: Added **Rename...** to the **File** menu for quick renaming of the active tab.
- **Reset Confirmation Prompts**: Added confirmation prompts before restoring Preferences or Keyboard Shortcuts to their default values.
- **Donate & About Links**: Added Donate menu options and support links in the About footer.

### Changed

- **Consistent Light & Dark Themes**: Refined visual consistency across dialogs, settings panels, console output, and preview status screens in both Light and Dark modes.
- **Faster Startup & Offline Python**: Language highlights load on demand to speed up initial load, and the Python runtime is cached for offline execution.

### Fixed

- **Mermaid Preview on Mobile & Desktop**:
  - Fixed the Preview Panel header overflowing on narrow mobile screens.
  - Added touch drag-to-pan and two-finger pinch-to-zoom support on mobile devices.
  - Enabled direct mouse-wheel and trackpad zooming on desktop without requiring `Ctrl`.

## [1.1.7] - 2026-09-24

### Added

- **Preview Session Memory**: Remembers table sorting, filtering, pagination, and view state per tab.
- **WYSIWYG Print & Export**: Improved print output to match the live preview layout.
- **CSV Styling Enhancements**: Expanded visual decoration options for CSV tables.

## [1.1.6] - 2026-09-23

### Added

- **CSV Decoration Rules**: Highlight and style cells/rows in CSV previews.
- **Go To Navigation**: Quickly jump to specific lines in the active document.
- **JSON Table View**: Inspect structured JSON data in an interactive table alongside tree/raw views.

### Changed

- **Performance Improvements**: Smoother editing and faster rendering for large files and data previews.

## [1.1.5] - 2026-09-20

### Added

- **Cloud Workspace Sync**: Sync workspaces to GitHub or Dropbox with optional password encryption.
- **Local Folder Integration**: Link and browse local project folders directly from the workspace.
- **Shortcut Mapper**: Customize keyboard shortcuts from **Settings → Shortcut Mapper...**.
- **Unicode / Hex Toggle**: Inspect and toggle Unicode / hexadecimal character representations.

## [1.1.4] - 2026-09-18

### Added

- **Initial Release**: Multi-tab hybrid text editor and live document viewer supporting Markdown, Mermaid diagrams, SVG, HTML, CSV, JSON, CSS, and in-browser Python execution.
