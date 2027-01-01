# 💻 Development & Extension Guide

## 1. Environment Requirements
- **Node.js**: >= 22.12 (Node 24 recommended)
- **Package Manager**: `pnpm` >= 10.x (Repository uses `pnpm@12.3.4`)

---

## 2. Common Commands (NPM Scripts)

```sh
# Install all workspace dependencies
pnpm install

# Start local development server (Vite)
pnpm dev

# Run unit tests (Vitest)
pnpm test

# Run Oxlint for code quality and convention checks
pnpm lint

# Compile TypeScript and bundle production PWA
pnpm build

# Verify bundle size, precache, and security budgets (run after build)
pnpm budget

# Run end-to-end tests (Playwright)
pnpm test:e2e

# Preview production build locally
pnpm preview
```

---

## 3. Extending Features

### Adding a New Language to CodeMirror 6:
1. Install the respective language package (e.g., `@codemirror/lang-rust`, `@codemirror/lang-go`).
2. Add the language identifier to `SupportedLanguage` in `src/core/types/file.types.ts`.
3. Register one `LanguageDescriptor` entry in `src/core/languages/languageRegistry.ts` (file extensions, default extension, default preview type, `showInMenu`, and dynamic `loadCodeMirrorExtension` or `loadCodeMirrorExtensionFactory`). The **Syntax** menu and file detection read directly from this registry.
4. If the package should live in its own on-demand runtime chunk, add a `manualChunks` rule in `vite.config.ts` so it matches `CODEMIRROR_LANG_RUNTIME_REGEX`.

### Adding a New Preview Viewer:
1. Define the viewer type under `previewType` (`'markdown' | 'mermaid' | 'svg' | 'image' | 'custom'`).
2. Create the adapter component under `src/features/preview/adapters/` and register it with `React.lazy(...)` in `src/features/preview/adapters/registry.ts`.

See [Performance & UX Optimization Standards](PERFORMANCE_UX_GUIDE.md) for code-splitting and caching rules.

---

## 4. Coding Standards
- **TypeScript**: Strict mode with `verbatimModuleSyntax: true`. Always use `import type { ... }` when importing interfaces or type aliases.
- **Design Tokens**: Style UI elements using design tokens from `src/index.css` (`var(--bg-editor)`, `var(--accent)`, `var(--text-main)`) rather than arbitrary hardcoded hex codes.
- **Conventional Commits**: Enforce standard commit message prefixes: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `chore:`.
