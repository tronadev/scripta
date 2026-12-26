---
name: context-retrieval
description: >-
  Guides optimal context retrieval and codebase exploration in Scripta using
  lsp-ts MCP, codegraph MCP, and ripgrep (rg), with mandatory fallback reporting
  when any preferred tool is unavailable.
---

# Context Retrieval & Code Exploration Runbook

Use the most accurate, lowest-noise tool for each kind of lookup before falling back to broader scans.

---

## When to Activate This Skill

- Searching for strings, CSS tokens, Tailwind classes, comments, or config keys across the repo.
- Tracing where a TypeScript symbol, hook, store slice, or type is defined or referenced.
- Renaming exported symbols or checking diagnostics for a specific file.
- Mapping architecture or data/event flows spanning multiple features (e.g., `editor`, `tabs`, `preview`, `settings`, `storage`).

---

## Tool Priority

1. **`lsp-ts` MCP (TypeScript semantics)**
   - Use for: `definition`, `references`, `hover`, `diagnostics`, `rename_symbol`, and targeted symbol edits.
   - Prefer over `rg`/`grep` whenever looking up a symbol name that could match comments, strings, or unrelated identifiers.

2. **`codegraph` MCP (`codegraph_explore`)**
   - Use for: broad architectural surveys, dependency graphs, and multi-feature call/data flows.
   - Skip for simple 1–2 file lookups where `lsp-ts` or `rg` is faster and lighter.

3. **`rg` (ripgrep) for text & regex search**
   - Always use `rg` instead of `grep` for literal text, regex, UI copy, CSS tokens, and filenames.
   - Respects `.gitignore` automatically and skips `node_modules/` and `dist/`.
   - Useful flags:
     - `rg -n "<pattern>" src/` — line-numbered matches.
     - `rg -F "<literal>" src/` — fixed-string match (no regex escaping).
     - `rg -l "<pattern>" src/` — list matching files only.
     - `rg --glob "*.test.*" "<pattern>"` — scope to test files.

---

## Fallback & Mandatory Reporting Policy

Never silently degrade to a weaker tool when a preferred one is missing or unavailable:

| Preferred Tool | Fallback Action | Required Final-Reply Note |
| :--- | :--- | :--- |
| **`rg` (ripgrep)** | Use `grep -rn` (excluding `node_modules`/`dist` as needed) | Briefly note that `rg` was not installed/available and `grep` was used as fallback. |
| **`lsp-ts` MCP** | Use `rg` + `read_file` (and `tsc -b` for diagnostics) | Briefly note that `lsp-ts` MCP was unavailable when needed for semantic lookup/refactor. |
| **`codegraph` MCP** | Use `lsp-ts` + `rg` + targeted `read_file` | Briefly note that `codegraph` MCP was unavailable when needed for cross-feature exploration. |

Keep the fallback note concise (1 line at the end of the final response) so the user can fix or enable the missing tool without cluttering the main answer.

---

## Quick Decision Matrix

- "Where is `useSettingsStore` referenced?" → `lsp-ts` `references`.
- "Find all occurrences of `Reset All Settings` in source and tests" → `rg -F "Reset All Settings" src/ e2e/`.
- "How do `TabBar`, `editor`, and `preview` sync active file state?" → `codegraph_explore` (fallback: `lsp-ts` + `rg`).
- "Does `LayoutTab.tsx` have type errors?" → `lsp-ts` `diagnostics` (fallback: `tsc -b`).
