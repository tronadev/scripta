/**
 * Strips balanced angle-bracket generic argument lists immediately preceding
 * `(` (e.g. `arr.reduce<Record<K, V[]>>(`) without breaking `<` comparisons.
 */
function stripCallGenerics(code: string): string {
  let result = "";
  let i = 0;

  while (i < code.length) {
    const ch = code[i];
    // Match `<` only when preceded by an identifier character (e.g. `reduce<...>(`)
    if (ch === "<" && i > 0 && /[A-Za-z0-9_$]/.test(code[i - 1])) {
      let depth = 1;
      let j = i + 1;
      let valid = true;

      while (j < code.length && depth > 0) {
        const c = code[j];
        if (c === "<") depth++;
        else if (c === ">") depth--;
        else if (c === ";" || c === "{") {
          valid = false;
          break;
        }
        j++;
      }

      if (valid && depth === 0) {
        // Confirm followed by optional whitespace and `(`
        let k = j;
        while (k < code.length && /\s/.test(code[k])) k++;
        if (code[k] === "(") {
          i = j;
          continue;
        }
      }
    }

    result += ch;
    i++;
  }

  return result;
}

/**
 * Strips parameter type annotations inside a single parameter list string
 * (e.g. `tasks: readonly TaskItem[], count: number = 0`).
 */
function stripParamListAnnotations(params: string): string {
  // Split top-level parameters respecting nested `<>`, `()`, `[]`, `{}`
  const parts: string[] = [];
  let current = "";
  let angle = 0;
  let paren = 0;
  let bracket = 0;
  let brace = 0;

  for (let i = 0; i < params.length; i++) {
    const ch = params[i];
    if (ch === "<") angle++;
    else if (ch === ">" && angle > 0) angle--;
    else if (ch === "(") paren++;
    else if (ch === ")" && paren > 0) paren--;
    else if (ch === "[") bracket++;
    else if (ch === "]" && bracket > 0) bracket--;
    else if (ch === "{") brace++;
    else if (ch === "}" && brace > 0) brace--;

    if (
      ch === "," &&
      angle === 0 &&
      paren === 0 &&
      bracket === 0 &&
      brace === 0
    ) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);

  return parts
    .map((part) => {
      // Preserve destructured default values or trailing whitespace; strip `name?: Type`
      const eqIdx = findTopLevelEquals(part);
      const head = eqIdx >= 0 ? part.slice(0, eqIdx) : part;
      const tail = eqIdx >= 0 ? part.slice(eqIdx) : "";
      const colonIdx = findTopLevelColon(head);
      if (colonIdx >= 0) {
        return head.slice(0, colonIdx).replace(/\?\s*$/, "") + tail;
      }
      return part;
    })
    .join(",");
}

function findTopLevelColon(str: string): number {
  let brace = 0;
  let bracket = 0;
  let paren = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "{") brace++;
    else if (ch === "}" && brace > 0) brace--;
    else if (ch === "[") bracket++;
    else if (ch === "]" && bracket > 0) bracket--;
    else if (ch === "(") paren++;
    else if (ch === ")" && paren > 0) paren--;
    else if (ch === ":" && brace === 0 && bracket === 0 && paren === 0) {
      return i;
    }
  }
  return -1;
}

function findTopLevelEquals(str: string): number {
  let angle = 0;
  let brace = 0;
  let bracket = 0;
  let paren = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "<") angle++;
    else if (ch === ">" && angle > 0) angle--;
    else if (ch === "{") brace++;
    else if (ch === "}" && brace > 0) brace--;
    else if (ch === "[") bracket++;
    else if (ch === "]" && bracket > 0) bracket--;
    else if (ch === "(") paren++;
    else if (ch === ")" && paren > 0) paren--;
    else if (
      ch === "=" &&
      str[i + 1] !== ">" &&
      str[i + 1] !== "=" &&
      str[i - 1] !== "!" &&
      str[i - 1] !== "=" &&
      angle === 0 &&
      brace === 0 &&
      bracket === 0 &&
      paren === 0
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * Lightweight browser-safe TypeScript syntax stripper.
 * Removes module exports, type declarations, interfaces, generics,
 * type assertions, and parameter/variable/return annotations so
 * TypeScript snippets can run inside the JS Console sandbox without
 * corrupting object literals.
 */
export function stripTypeScriptAnnotations(code: string): string {
  let out = code
    // Remove interface declarations (both multi-line and single-line)
    .replace(
      /(?:export\s+)?interface\s+[A-Za-z0-9_<>,\s]+(?:extends\s+[A-Za-z0-9_<>,.\s]+)?\s*\{[\s\S]*?\}(?:;)?/g,
      "",
    )
    // Remove type alias declarations
    .replace(/(?:export\s+)?type\s+[A-Za-z0-9_<>,\s]+=\s*[\s\S]*?;/g, "")
    // Strip leading `export` / `export default` so scripts run in sandbox function scope
    .replace(
      /^[ \t]*export\s+(?:default\s+)?(?=(?:async\s+)?(?:function|class|const|let|var)\b)/gm,
      "",
    )
    // Remove 'as Type' type assertions
    .replace(/\s+as\s+[A-Za-z0-9_<>[\]|&\s]+/g, "")
    // Remove variable type annotations: `const x: Type = ...`
    .replace(
      /(\b(?:const|let|var)\s+[A-Za-z0-9_$]+)\s*:\s*[^=;\n]+(?=\s*[=;])/g,
      "$1",
    )
    // Remove return type annotations on functions: '): string {' or '): void =>'
    .replace(/\)\s*:\s*[A-Za-z0-9_<>[\],|\s&'"?]+(?=\s*(=>|\{))/g, ") ");

  // Strip parameter type annotations in `function name(...)` declarations
  out = out.replace(
    /(\bfunction(?:\s+[A-Za-z0-9_$]+)?\s*)(?:<[A-Za-z0-9_,\s]+>\s*)?\(([^)]*)\)/g,
    (_match, prefix: string, params: string) =>
      `${prefix}(${stripParamListAnnotations(params)})`,
  );

  // Strip balanced generic type arguments on calls like `.reduce<Record<K, V[]>>(`
  out = stripCallGenerics(out);

  return out;
}
