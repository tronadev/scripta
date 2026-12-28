import type {
  LegacyScriptFunction,
  LegacyScriptMetadata,
  LegacyScriptsExportBundle,
} from "../types/legacy.types";
import type {
  ScriptExportBundleV2,
  ScriptFolder,
  ScriptInputDef,
  ScriptInputType,
  ScriptSampleTest,
  ScriptTarget,
  UserScript,
} from "../types/script.types";
import { migrateLegacyScriptsToV2 } from "./scriptMigration";

const VALID_INPUT_TYPES = new Set<ScriptInputType>([
  "tab",
  "dropdown",
  "int",
  "string",
  "text",
  "boolean",
  "datetime",
]);

const VALID_TARGETS = new Set<ScriptTarget>(["tab", "selection", "none"]);

const IDENTIFIER_REGEX = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateUserScript(
  script: Partial<UserScript>,
): ValidationResult {
  const errors: string[] = [];

  if (!script.name || !script.name.trim()) {
    errors.push("Script name is required.");
  }

  if (script.target !== undefined && !VALID_TARGETS.has(script.target)) {
    errors.push(`Invalid target "${String(script.target)}".`);
  }

  if (typeof script.code !== "string" || !script.code.trim()) {
    errors.push("Script code cannot be empty.");
  }

  if (script.inputs !== undefined) {
    if (!Array.isArray(script.inputs)) {
      errors.push("Inputs must be an array.");
    } else {
      const seenNames = new Set<string>();
      for (let i = 0; i < script.inputs.length; i++) {
        const inp = script.inputs[i];
        const label = `Input #${i + 1}`;
        if (!inp || typeof inp !== "object") {
          errors.push(`${label} must be an object.`);
          continue;
        }
        const trimmedName = inp.name?.trim() || "";
        if (!trimmedName || !IDENTIFIER_REGEX.test(trimmedName)) {
          errors.push(
            `${label} name "${trimmedName}" must be a valid JavaScript identifier.`,
          );
        } else if (seenNames.has(trimmedName)) {
          errors.push(`Duplicate input name "${trimmedName}".`);
        } else {
          seenNames.add(trimmedName);
        }

        if (!VALID_INPUT_TYPES.has(inp.type)) {
          errors.push(`${label} has unsupported type "${String(inp.type)}".`);
        }

        if (
          inp.type === "dropdown" &&
          (!Array.isArray(inp.options) || inp.options.length === 0)
        ) {
          errors.push(
            `${label} ("${trimmedName}") is a dropdown and requires at least one option.`,
          );
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function sanitizeInputs(inputs: ScriptInputDef[]): ScriptInputDef[] {
  return inputs.map((inp) => ({
    ...inp,
    name: inp.name.trim(),
    label: inp.label.trim() || inp.name.trim(),
    ...(inp.type === "dropdown"
      ? {
          options: (inp.options ?? []).map((o) => o.trim()).filter(Boolean),
        }
      : {}),
  }));
}

export function formatExportFilename(prefix = "scripta_scripts"): string {
  return `${prefix}_${new Date().toISOString().slice(0, 10)}.json`;
}

export function serializeExportBundle(
  scripts: UserScript[],
  folders: ScriptFolder[],
): string {
  const usedFolderIds = new Set(
    scripts.map((s) => s.folderId).filter((id): id is string => Boolean(id)),
  );
  const includedFolders = folders
    .filter((f) => usedFolderIds.has(f.id))
    .sort((a, b) => a.order - b.order);

  const bundle: ScriptExportBundleV2 = {
    format: "scripta-scripts",
    schemaVersion: 2,
    exportedAt: Date.now(),
    folders: includedFolders,
    scripts: [...scripts].sort((a, b) => a.order - b.order),
  };

  return JSON.stringify(bundle, null, 2);
}

export interface ParsedImportBundle {
  folders: ScriptFolder[];
  scripts: UserScript[];
  networkScripts: UserScript[];
  isLegacy: boolean;
}

export type ImportConflictStrategy = "skip" | "duplicate" | "overwrite";

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSampleTest(value: unknown): ScriptSampleTest | undefined {
  if (!isObjectRecord(value)) return undefined;
  if (typeof value.input !== "string" || typeof value.output !== "string") {
    return undefined;
  }
  const sample: ScriptSampleTest = {
    input: value.input,
    output: value.output,
  };
  if (isObjectRecord(value.inputs)) {
    sample.inputs = value.inputs;
  }
  return sample;
}

export function parseImportBundle(
  jsonStr: string,
  legacyFunctions: LegacyScriptFunction[] = [],
  now = Date.now(),
): ParsedImportBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(
      `Invalid JSON file: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!isObjectRecord(parsed)) {
    throw new Error("Import file must contain a JSON object.");
  }

  // Case 1: v2 export bundle
  if (
    parsed.format === "scripta-scripts" ||
    parsed.schemaVersion === 2 && Array.isArray(parsed.scripts)
  ) {
    const folders: ScriptFolder[] = Array.isArray(parsed.folders)
      ? parsed.folders
          .filter(
            (f): f is ScriptFolder =>
              isObjectRecord(f) &&
              typeof f.id === "string" &&
              typeof f.name === "string" &&
              f.name.trim().length > 0,
          )
          .map((f, idx) => ({
            id: f.id,
            name: f.name.trim(),
            order: typeof f.order === "number" ? f.order : idx,
            createdAt: typeof f.createdAt === "number" ? f.createdAt : now,
            updatedAt: typeof f.updatedAt === "number" ? f.updatedAt : now,
          }))
      : [];

    const scriptsRaw = Array.isArray(parsed.scripts) ? parsed.scripts : [];
    const scripts: UserScript[] = [];
    for (let i = 0; i < scriptsRaw.length; i++) {
      const candidate = scriptsRaw[i];
      if (!isObjectRecord(candidate)) continue;
      const script: UserScript = {
        schemaVersion: 2,
        id:
          typeof candidate.id === "string" && candidate.id.trim()
            ? candidate.id.trim()
            : `script_${now}_${i}`,
        name:
          typeof candidate.name === "string" ? candidate.name.trim() : "",
        description:
          typeof candidate.description === "string"
            ? candidate.description
            : "",
        folderId:
          typeof candidate.folderId === "string" ? candidate.folderId : null,
        order: typeof candidate.order === "number" ? candidate.order : i,
        target:
          candidate.target === "selection" || candidate.target === "none"
            ? candidate.target
            : "tab",
        permissions:
          isObjectRecord(candidate.permissions) &&
          typeof candidate.permissions.network === "boolean"
            ? { network: candidate.permissions.network }
            : { network: false },
        inputs: Array.isArray(candidate.inputs)
          ? (candidate.inputs as ScriptInputDef[])
          : [],
        code: typeof candidate.code === "string" ? candidate.code : "",
        ...(typeof candidate.sampleInput === "string"
          ? { sampleInput: candidate.sampleInput }
          : {}),
        ...(parseSampleTest(candidate.sampleTest)
          ? { sampleTest: parseSampleTest(candidate.sampleTest) }
          : {}),
        ...(typeof candidate.author === "string"
          ? { author: candidate.author }
          : {}),
        ...(typeof candidate.version === "string"
          ? { version: candidate.version }
          : {}),
        pinned: Boolean(candidate.pinned),
        createdAt:
          typeof candidate.createdAt === "number" ? candidate.createdAt : now,
        updatedAt:
          typeof candidate.updatedAt === "number" ? candidate.updatedAt : now,
      };
      const check = validateUserScript(script);
      if (!check.valid) {
        throw new Error(
          `Script "${script.name || `#${i + 1}`}" is invalid: ${check.errors.join(" ")}`,
        );
      }
      scripts.push(script);
    }

    if (scripts.length === 0 && folders.length === 0) {
      throw new Error("Import bundle contains no valid scripts or folders.");
    }

    return {
      folders,
      scripts,
      networkScripts: scripts.filter((s) => s.permissions?.network),
      isLegacy: false,
    };
  }

  // Case 2: v1 legacy bundle
  if (Array.isArray(parsed.scripts)) {
    const legacyBundle = parsed as unknown as Partial<LegacyScriptsExportBundle>;
    const combinedLegacyFns: LegacyScriptFunction[] = [
      ...legacyFunctions,
      ...(Array.isArray(legacyBundle.functions) ? legacyBundle.functions : []),
    ];
    const migrated = migrateLegacyScriptsToV2(
      legacyBundle.scripts ?? [],
      combinedLegacyFns,
      [],
      now,
    );
    if (migrated.scripts.length === 0) {
      throw new Error("Legacy bundle contains no scripts.");
    }
    return {
      folders: migrated.folders,
      scripts: migrated.scripts,
      networkScripts: migrated.scripts.filter((s) => s.permissions?.network),
      isLegacy: true,
    };
  }

  // Case 3: Single script JSON (v2 or v1)
  if (typeof parsed.name === "string" && typeof parsed.code === "string") {
    if (parsed.schemaVersion === 2) {
      const wrapped = serializeExportBundle(
        [
          {
            schemaVersion: 2,
            id:
              typeof parsed.id === "string" && parsed.id.trim()
                ? parsed.id.trim()
                : `script_${now}_0`,
            name: parsed.name,
            description:
              typeof parsed.description === "string" ? parsed.description : "",
            folderId:
              typeof parsed.folderId === "string" ? parsed.folderId : null,
            order: typeof parsed.order === "number" ? parsed.order : 0,
            target:
              parsed.target === "selection" || parsed.target === "none"
                ? parsed.target
                : "tab",
            permissions:
              isObjectRecord(parsed.permissions) &&
              typeof parsed.permissions.network === "boolean"
                ? { network: parsed.permissions.network }
                : { network: false },
            inputs: Array.isArray(parsed.inputs)
              ? (parsed.inputs as ScriptInputDef[])
              : [],
            code: parsed.code,
            ...(typeof parsed.sampleInput === "string"
              ? { sampleInput: parsed.sampleInput }
              : {}),
            ...(parseSampleTest(parsed.sampleTest)
              ? { sampleTest: parseSampleTest(parsed.sampleTest) }
              : {}),
            ...(typeof parsed.author === "string"
              ? { author: parsed.author }
              : {}),
            ...(typeof parsed.version === "string"
              ? { version: parsed.version }
              : {}),
            pinned: Boolean(parsed.pinned),
            createdAt: now,
            updatedAt: now,
          },
        ],
        [],
      );
      return parseImportBundle(wrapped, legacyFunctions, now);
    }

    const migrated = migrateLegacyScriptsToV2(
      [parsed as unknown as LegacyScriptMetadata],
      legacyFunctions,
      [],
      now,
    );
    return {
      folders: migrated.folders,
      scripts: migrated.scripts,
      networkScripts: migrated.scripts.filter((s) => s.permissions?.network),
      isLegacy: true,
    };
  }

  throw new Error(
    "Unrecognized script JSON format. Expected a Scripta v2 bundle, v1 bundle, or single script object.",
  );
}

export function applyImportStrategy(
  incoming: UserScript[],
  existing: UserScript[],
  strategy: ImportConflictStrategy,
  makeId: () => string = () =>
    `script_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
): { toSave: UserScript[]; skippedCount: number; replacedCount: number } {
  const existingIds = new Set(existing.map((s) => s.id));
  const toSave: UserScript[] = [];
  let skippedCount = 0;
  let replacedCount = 0;

  let nextOrder = existing.reduce((max, s) => Math.max(max, s.order), -1) + 1;

  for (const script of incoming) {
    if (!existingIds.has(script.id)) {
      toSave.push({ ...script, order: nextOrder++ });
      continue;
    }

    if (strategy === "skip") {
      skippedCount += 1;
      continue;
    }

    if (strategy === "overwrite") {
      replacedCount += 1;
      toSave.push({ ...script, updatedAt: Date.now() });
      continue;
    }

    // duplicate
    toSave.push({
      ...script,
      id: makeId(),
      name: `${script.name} (Copy)`,
      order: nextOrder++,
      updatedAt: Date.now(),
    });
  }

  return { toSave, skippedCount, replacedCount };
}

export interface RawScriptDraft {
  name: string;
  description: string;
  target: ScriptTarget;
  permissions?: { network?: boolean };
  inputs: ScriptInputDef[];
  sampleInput?: string;
  sampleTest?: ScriptSampleTest;
  author?: string;
  version?: string;
  code: string;
}

export function toRawScriptJson(draft: RawScriptDraft): string {
  return JSON.stringify(
    {
      schemaVersion: 2,
      name: draft.name.trim(),
      description: draft.description.trim(),
      target: draft.target,
      permissions: { network: Boolean(draft.permissions?.network) },
      version: draft.version?.trim() || "1.0.0",
      author: draft.author?.trim() || "",
      inputs: draft.inputs,
      ...(draft.sampleInput?.trim()
        ? { sampleInput: draft.sampleInput.trim() }
        : {}),
      ...(draft.sampleTest ? { sampleTest: draft.sampleTest } : {}),
      code: draft.code,
    },
    null,
    2,
  );
}

export function parseRawScriptJson(jsonText: string): RawScriptDraft {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(
      `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!isObjectRecord(parsed)) {
    throw new Error("Script JSON must be an object.");
  }

  const draft: RawScriptDraft = {
    name: typeof parsed.name === "string" ? parsed.name.trim() : "",
    description:
      typeof parsed.description === "string" ? parsed.description : "",
    target:
      parsed.target === "selection" || parsed.target === "none"
        ? parsed.target
        : "tab",
    permissions:
      isObjectRecord(parsed.permissions) &&
      typeof parsed.permissions.network === "boolean"
        ? { network: parsed.permissions.network }
        : { network: false },
    inputs: Array.isArray(parsed.inputs)
      ? (parsed.inputs as ScriptInputDef[])
      : [],
    sampleInput:
      typeof parsed.sampleInput === "string" ? parsed.sampleInput : "",
    sampleTest: parseSampleTest(parsed.sampleTest),
    author: typeof parsed.author === "string" ? parsed.author : "",
    version: typeof parsed.version === "string" ? parsed.version : "1.0.0",
    code: typeof parsed.code === "string" ? parsed.code : "",
  };

  const check = validateUserScript(draft);
  if (!check.valid) {
    throw new Error(check.errors.join(" "));
  }

  return draft;
}

export function buildDefaultInputValues(
  inputs: ScriptInputDef[],
  activeTabId?: string | null,
  firstTabId?: string | null,
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const inp of inputs) {
    if (inp.type === "tab") {
      values[inp.name] = activeTabId || firstTabId || "";
    } else if (inp.type === "boolean") {
      values[inp.name] = Boolean(inp.defaultValue ?? false);
    } else if (inp.type === "int") {
      values[inp.name] =
        typeof inp.defaultValue === "number"
          ? inp.defaultValue
          : Number(inp.defaultValue ?? 0) || 0;
    } else if (inp.type === "dropdown") {
      values[inp.name] =
        inp.defaultValue !== undefined
          ? String(inp.defaultValue)
          : inp.options?.[0] ?? "";
    } else {
      values[inp.name] =
        inp.defaultValue !== undefined ? String(inp.defaultValue) : "";
    }
  }
  return values;
}
