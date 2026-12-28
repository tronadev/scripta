import type {
  LegacyScriptEmbeddedFunction,
  LegacyScriptFunction,
  LegacyScriptMetadata,
} from "../types/legacy.types";
import type { ScriptFolder, UserScript } from "../types/script.types";

const MIGRATION_MARKER = "// --- Migrated Legacy Helper Functions ---";

const BUILTIN_FUNCTION_IDS = new Set([
  "fn_capitalize",
  "fn_slugify",
  "fn_sort_lines",
  "fn_remove_duplicate_lines",
  "fn_trim_lines",
  "fn_filter_lines",
  "fn_json_prettify",
  "fn_json_minify",
  "fn_csv_to_json",
  "fn_json_to_csv",
  "fn_base64_encode",
  "fn_base64_decode",
  "fn_url_encode_decode",
  "fn_color_converter",
  "fn_xor_cipher",
  "fn_insert_separator",
  "fn_case_converter",
  "fn_html_entities",
]);

export function isUserScriptV2(
  item: UserScript | LegacyScriptMetadata,
): item is UserScript {
  return (
    "schemaVersion" in item &&
    item.schemaVersion === 2 &&
    typeof item.order === "number"
  );
}

function slugifyFolderId(name: string, index: number): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `folder_${slug || index}_${index}`;
}

function collectCustomFunctions(
  legacy: LegacyScriptMetadata,
  legacyFunctionsMap: Map<string, LegacyScriptFunction>,
): Array<{ name: string; params: string[]; code: string }> {
  const collected = new Map<
    string,
    { name: string; params: string[]; code: string }
  >();

  // 1. Inspect embedded functions on the script itself
  if (Array.isArray(legacy.functions)) {
    for (const fn of legacy.functions as LegacyScriptEmbeddedFunction[]) {
      if (!fn?.name || !fn.code?.trim()) continue;
      if (fn.source === "builtin" || BUILTIN_FUNCTION_IDS.has(fn.id)) continue;
      collected.set(fn.name.trim(), {
        name: fn.name.trim(),
        params: Array.isArray(fn.params) ? fn.params : [],
        code: fn.code,
      });
    }
  }

  // 2. Inspect usedFunctionIds pointing to non-builtin standalone functions
  if (Array.isArray(legacy.usedFunctionIds)) {
    for (const id of legacy.usedFunctionIds) {
      if (BUILTIN_FUNCTION_IDS.has(id)) continue;
      const standalone = legacyFunctionsMap.get(id);
      if (!standalone || standalone.isBuiltin || !standalone.code?.trim()) {
        continue;
      }
      if (!collected.has(standalone.name.trim())) {
        collected.set(standalone.name.trim(), {
          name: standalone.name.trim(),
          params: Array.isArray(standalone.params) ? standalone.params : [],
          code: standalone.code,
        });
      }
    }
  }

  return Array.from(collected.values());
}

function appendInlineHelpers(
  code: string,
  helpers: Array<{ name: string; params: string[]; code: string }>,
): string {
  if (helpers.length === 0 || code.includes(MIGRATION_MARKER)) {
    return code;
  }

  const helperDecls = helpers.map((fn) => {
    const paramsStr = fn.params.join(", ");
    const indentedBody = fn.code
      .split(/\r?\n/)
      .map((line) => `  ${line}`)
      .join("\n");
    return `async function ${fn.name}(${paramsStr}) {\n${indentedBody}\n}`;
  });

  const bindings = helpers.map(
    (fn) => `  context.functions[${JSON.stringify(fn.name)}] = ${fn.name};`,
  );

  // Attach custom helpers onto context.functions if `run` is present via a small prelude wrapper
  const helperBlock = [
    "",
    MIGRATION_MARKER,
    ...helperDecls,
    "if (typeof run === 'function') {",
    "  const __scriptaOrigRun = run;",
    "  run = async function (inputs, context) {",
    "    context.functions = Object.assign({}, context.utils, context.functions);",
    ...bindings,
    "    return await __scriptaOrigRun(inputs, context);",
    "  };",
    "}",
  ].join("\n");

  return `${code.trimEnd()}\n${helperBlock}\n`;
}

export interface MigrationResult {
  scripts: UserScript[];
  folders: ScriptFolder[];
  didMigrate: boolean;
  migratedScriptCount: number;
  createdFolderCount: number;
}

/**
 * Pure, idempotent migration from Scripta Scripts v1 (`LegacyScriptMetadata`
 * + standalone `LegacyScriptFunction[]`) to normalized v2 (`UserScript[]` +
 * `ScriptFolder[]`).
 */
export function migrateLegacyScriptsToV2(
  rawScripts: Array<UserScript | LegacyScriptMetadata>,
  legacyFunctions: LegacyScriptFunction[] = [],
  existingFolders: ScriptFolder[] = [],
  now = Date.now(),
): MigrationResult {
  const folderMap = new Map<string, ScriptFolder>();
  const folderByName = new Map<string, ScriptFolder>();

  for (const folder of existingFolders) {
    folderMap.set(folder.id, folder);
    folderByName.set(folder.name.trim().toLowerCase(), folder);
  }

  const legacyFunctionsMap = new Map<string, LegacyScriptFunction>();
  for (const fn of legacyFunctions) {
    legacyFunctionsMap.set(fn.id, fn);
  }

  let nextFolderOrder =
    existingFolders.reduce((max, f) => Math.max(max, f.order), -1) + 1;
  let createdFolderCount = 0;
  let migratedScriptCount = 0;
  let didMigrate = false;

  const ensureFolder = (groupName: string): ScriptFolder => {
    const trimmed = groupName.trim();
    const key = trimmed.toLowerCase();
    const existing = folderByName.get(key);
    if (existing) return existing;

    const folder: ScriptFolder = {
      id: slugifyFolderId(trimmed, nextFolderOrder),
      name: trimmed,
      order: nextFolderOrder,
      createdAt: now,
      updatedAt: now,
    };
    nextFolderOrder += 1;
    folderMap.set(folder.id, folder);
    folderByName.set(key, folder);
    createdFolderCount += 1;
    didMigrate = true;
    return folder;
  };

  const scripts: UserScript[] = rawScripts.map((raw, index) => {
    if (isUserScriptV2(raw)) {
      return raw;
    }

    didMigrate = true;
    migratedScriptCount += 1;

    const folderId =
      raw.group && raw.group.trim().length > 0
        ? ensureFolder(raw.group).id
        : null;

    const customHelpers = collectCustomFunctions(raw, legacyFunctionsMap);
    const migratedCode = appendInlineHelpers(raw.code || "", customHelpers);

    return {
      schemaVersion: 2,
      id: raw.id || `script_${now}_${index}`,
      name: raw.name?.trim() || `Untitled Script ${index + 1}`,
      description: raw.description || "",
      folderId,
      order: index,
      target: raw.target === "selection" ? "selection" : "tab",
      permissions: { network: false },
      inputs: Array.isArray(raw.inputs) ? raw.inputs : [],
      code: migratedCode,
      ...(raw.sampleInput ? { sampleInput: raw.sampleInput } : {}),
      ...(raw.author ? { author: raw.author } : {}),
      ...(raw.version ? { version: raw.version } : {}),
      pinned: false,
      createdAt: raw.createdAt || now,
      updatedAt: raw.updatedAt || now,
    };
  });

  scripts.sort((a, b) => a.order - b.order);
  const folders = Array.from(folderMap.values()).sort(
    (a, b) => a.order - b.order,
  );

  return {
    scripts,
    folders,
    didMigrate,
    migratedScriptCount,
    createdFolderCount,
  };
}
