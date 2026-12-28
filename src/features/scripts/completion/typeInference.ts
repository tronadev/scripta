import type { ScriptInputDef } from "../types/script.types";
import type { InferredSymbol, InferredTypeName } from "./types";

const JSDOC_TYPE_MAP: Record<string, InferredTypeName> = {
  string: "string",
  str: "string",
  number: "number",
  num: "number",
  int: "number",
  boolean: "boolean",
  bool: "boolean",
  array: "array",
  date: "date",
  regexp: "regexp",
  map: "map",
  set: "set",
  promise: "promise",
  url: "url",
  urlsearchparams: "urlSearchParams",
  error: "error",
  object: "object",
  crypto: "crypto",
  subtlecrypto: "subtleCrypto",
};

function parseJsDocType(raw: string): InferredTypeName | null {
  const trimmed = raw.trim();
  if (trimmed.endsWith("[]")) return "array";
  const baseName = trimmed.replace(/<.*>$/, "").trim();
  return JSDOC_TYPE_MAP[baseName.toLowerCase()] ?? null;
}

function inferFromInputDef(input?: ScriptInputDef): InferredTypeName | null {
  if (!input) return null;
  switch (input.type) {
    case "int":
      return "number";
    case "boolean":
      return "boolean";
    case "tab":
      return "tabObject";
    case "string":
    case "text":
    case "dropdown":
    case "datetime":
      return "string";
    default:
      return null;
  }
}

function extractObjectKeys(objBody: string): string[] {
  const keys = new Set<string>();
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let quote: string | null = null;

  for (let i = 0; i < objBody.length; i++) {
    const ch = objBody[i];
    if (quote) {
      current += ch;
      if (ch === quote && objBody[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "{" || ch === "[" || ch === "(") depth += 1;
    else if (ch === "}" || ch === "]" || ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());

  for (const part of parts) {
    const keyMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s*(?::|$)/.exec(part);
    if (keyMatch?.[1]) {
      keys.add(keyMatch[1]);
    }
  }
  return Array.from(keys);
}

/**
 * Infers the likely runtime symbol type from a JS variable initializer expression.
 */
export function inferExpressionType(
  expr: string,
  inputs: readonly ScriptInputDef[],
  knownSymbols: ReadonlyMap<string, InferredSymbol>,
): InferredSymbol | null {
  const trimmed = expr.trim().replace(/;$/, "").trim();
  if (!trimmed) return null;

  // 1. Literals
  if (trimmed.startsWith("[")) return { kind: "array" };
  if (
    trimmed.startsWith('"') ||
    trimmed.startsWith("'") ||
    trimmed.startsWith("`")
  ) {
    return { kind: "string" };
  }
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return {
      kind: "object",
      objectKeys: extractObjectKeys(trimmed.slice(1, -1)),
    };
  }
  if (trimmed === "true" || trimmed === "false") return { kind: "boolean" };
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) return { kind: "number" };
  if (/^\/.+\/[gimsuyv]*$/.test(trimmed)) return { kind: "regexp" };

  // 2. Constructors
  const newMatch = /^new\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/.exec(trimmed);
  if (newMatch) {
    const mapped = JSDOC_TYPE_MAP[newMatch[1].toLowerCase()];
    if (mapped) return { kind: mapped };
  }

  // 3. Scripta runtime context & inputs
  if (
    trimmed === "context.targetText" ||
    trimmed === "context.selectedText"
  ) {
    return { kind: "string" };
  }
  if (trimmed === "context.currentTab" || /^context\.getTab\s*\(/.test(trimmed)) {
    return { kind: "tabObject" };
  }
  if (/^context\.getAllTabs\s*\(/.test(trimmed)) return { kind: "array" };

  const inputMatch = /^inputs\.([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(trimmed);
  if (inputMatch) {
    const def = inputs.find((i) => i.name.trim() === inputMatch[1]);
    const kind = inferFromInputDef(def);
    if (kind) return { kind };
  }

  // 4. Well-known Web / JS API calls
  if (/^crypto\.randomUUID\s*\(/.test(trimmed)) return { kind: "string" };
  if (trimmed === "crypto.subtle") return { kind: "subtleCrypto" };
  if (/^crypto\.subtle\./.test(trimmed)) return { kind: "promise" };
  if (/^Math\.[A-Za-z]+\s*\(/.test(trimmed)) return { kind: "number" };
  if (/^Number\s*\(/.test(trimmed) || /^parse(?:Int|Float)\s*\(/.test(trimmed)) {
    return { kind: "number" };
  }
  if (/^Date\.now\s*\(/.test(trimmed)) return { kind: "number" };
  if (/^String\s*\(/.test(trimmed)) return { kind: "string" };
  if (/^JSON\.stringify\s*\(/.test(trimmed)) return { kind: "string" };
  if (
    /^Object\.(?:keys|values|entries)\s*\(/.test(trimmed) ||
    /^Array\.from\s*\(/.test(trimmed)
  ) {
    return { kind: "array" };
  }
  if (/^Boolean\s*\(/.test(trimmed) || /^Array\.isArray\s*\(/.test(trimmed)) {
    return { kind: "boolean" };
  }
  if (/^context\.(?:utils|functions)\.(?:sortLines|removeDuplicateLines|trimLines|filterLines|insertSeparator|convertCase|capitalize|slugify|removeAccents|stripHtml|jsonPrettify|jsonMinify|csvToJson|jsonToCsv|csvToMarkdownTable|colorConvert|base64Encode|base64Decode|xorCipher|formatBytes|formatNumber|romanConvert|convertBase|toHex|toQueryString)\s*\(/.test(trimmed)) {
    return { kind: "string" };
  }
  if (/^context\.(?:utils|functions)\.hashString\s*\(/.test(trimmed)) {
    return { kind: "promise" };
  }
  if (/^await\s+/.test(trimmed)) {
    const inner = trimmed.replace(/^await\s+/, "");
    return inferExpressionType(inner, inputs, knownSymbols);
  }

  // 5. Common chained method endings (e.g. text.split("\n"), items.join(","))
  if (/\.(?:split|match|map|filter|slice|flat|flatMap|concat)\s*\([^)]*\)\s*$/.test(trimmed)) {
    // Only assume string for slice when receiver is string
    if (/\.slice\s*\(/.test(trimmed)) {
      const receiver = trimmed.slice(0, trimmed.lastIndexOf(".slice"));
      const recType = inferExpressionType(receiver, inputs, knownSymbols);
      if (recType?.kind === "string") return { kind: "string" };
    }
    return { kind: "array" };
  }
  if (
    /\.(?:join|trim|trimStart|trimEnd|toUpperCase|toLowerCase|replace|replaceAll|toISOString|toFixed|toString)\s*\([^)]*\)\s*$/.test(
      trimmed,
    )
  ) {
    return { kind: "string" };
  }
  if (/\.(?:length|size|indexOf|lastIndexOf|findIndex|getTime)\s*(?:\([^)]*\))?\s*$/.test(trimmed)) {
    return { kind: "number" };
  }
  if (/\.(?:includes|startsWith|endsWith|some|every|has|test)\s*\([^)]*\)\s*$/.test(trimmed)) {
    return { kind: "boolean" };
  }

  // 6. Alias to another known variable
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(trimmed)) {
    return knownSymbols.get(trimmed) ?? null;
  }

  return null;
}

/**
 * Scans script source code to build a lightweight map of declared variable types,
 * respecting JSDoc `/** @type {T} *\/` annotations and common JS initializers.
 */
export function inferScriptSymbols(
  code: string,
  inputs: readonly ScriptInputDef[] = [],
): Map<string, InferredSymbol> {
  const symbols = new Map<string, InferredSymbol>();
  const lines = code.split(/\r?\n/);
  let pendingJsDocType: InferredTypeName | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    const jsDocMatch = /@type\s*\{\s*([^}]+?)\s*\}/.exec(line);
    if (jsDocMatch) {
      pendingJsDocType = parseJsDocType(jsDocMatch[1]);
      // Handle single-line `/** @type {string} */ const x = ...`
      if (!/(?:const|let|var)\s+/.test(line)) {
        continue;
      }
    }

    const declMatch = /^(?:\/\*\*.*?\*\/\s*)?(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(.+)$/.exec(
      line,
    );
    if (declMatch) {
      const varName = declMatch[1];
      const rhs = declMatch[2];
      if (pendingJsDocType) {
        symbols.set(varName, { kind: pendingJsDocType });
        pendingJsDocType = null;
      } else {
        const inferred = inferExpressionType(rhs, inputs, symbols);
        if (inferred) {
          symbols.set(varName, inferred);
        }
      }
    } else if (line.length > 0 && !line.startsWith("*") && !line.startsWith("//")) {
      pendingJsDocType = null;
    }
  }

  return symbols;
}
