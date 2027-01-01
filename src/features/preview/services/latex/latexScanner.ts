export interface BalancedGroupResult {
  content: string;
  /** Index immediately after the closing delimiter. */
  endIndex: number;
}

export interface LatexMacroDef {
  name: string;
  argCount: number;
  body: string;
}

export interface ExtractedMacros {
  definitions: LatexMacroDef[];
  /** KaTeX-compatible macro map (`\\name` -> body). */
  katexMacros: Record<string, string>;
}

/**
 * Computes starting character offsets for each 1-based line in `src`.
 */
export function computeLineOffsets(src: string): number[] {
  const offsets: number[] = [0];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10) {
      offsets.push(i + 1);
    }
  }
  return offsets;
}

/**
 * Binary-searches `lineOffsets` to return the 1-based line number for `charOffset`.
 */
export function offsetToLine(lineOffsets: readonly number[], charOffset: number): number {
  let lo = 0;
  let hi = lineOffsets.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineOffsets[mid] <= charOffset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return Math.max(1, hi + 1);
}

/**
 * Returns true if the character at `idx` is escaped by an odd number of backslashes.
 */
export function isEscaped(src: string, idx: number): boolean {
  let backslashes = 0;
  for (let i = idx - 1; i >= 0 && src.charCodeAt(i) === 92; i--) {
    backslashes++;
  }
  return backslashes % 2 === 1;
}

/**
 * Strips LaTeX `%...` line comments while preserving escaped `\%` and
 * keeping every `\n` intact so character offsets map to exact editor lines.
 */
export function stripLatexComments(src: string): string {
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let cutIdx = -1;
    for (let j = 0; j < line.length; j++) {
      if (line.charCodeAt(j) === 37 && !isEscaped(line, j)) {
        cutIdx = j;
        break;
      }
    }
    if (cutIdx !== -1) {
      lines[i] = line.slice(0, cutIdx);
    }
  }
  return lines.join("\n");
}

/**
 * Skips ASCII horizontal/vertical whitespace starting at `startIdx`.
 */
export function skipWhitespace(src: string, startIdx: number): number {
  let i = startIdx;
  while (i < src.length) {
    const ch = src.charCodeAt(i);
    if (ch === 32 || ch === 9 || ch === 10 || ch === 13) {
      i++;
    } else {
      break;
    }
  }
  return i;
}

/**
 * Reads a balanced delimiter group starting at `startIdx` (which must point
 * at `open`, e.g. `{` or `[`). Handles nested delimiters and backslash escapes.
 */
export function readBalancedGroup(
  src: string,
  startIdx: number,
  open = "{",
  close = "}",
): BalancedGroupResult | null {
  if (src[startIdx] !== open) return null;
  let depth = 0;
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\" && i + 1 < src.length) {
      i++; // Skip escaped char (e.g. \{, \}, \\)
      continue;
    }
    if (ch === open) {
      depth++;
    } else if (ch === close) {
      depth--;
      if (depth === 0) {
        return {
          content: src.slice(startIdx + 1, i),
          endIndex: i + 1,
        };
      }
    }
  }
  return null;
}

/**
 * Extracts `\newcommand`, `\renewcommand`, and `\providecommand` definitions
 * from a LaTeX preamble (or full document) using balanced-brace parsing.
 */
export function extractMacroDefinitions(src: string): ExtractedMacros {
  const definitions: LatexMacroDef[] = [];
  const katexMacros: Record<string, string> = {};
  const cmdRe = /\\(?:re)?(?:new|provide)command\*?\s*/g;
  let match: RegExpExecArray | null;

  while ((match = cmdRe.exec(src)) !== null) {
    let cursor = match.index + match[0].length;
    let name = "";

    if (src[cursor] === "{") {
      const nameGroup = readBalancedGroup(src, cursor, "{", "}");
      if (!nameGroup) continue;
      name = nameGroup.content.trim();
      cursor = skipWhitespace(src, nameGroup.endIndex);
    } else if (src[cursor] === "\\") {
      const nameMatch = /^\\[A-Za-z@]+/.exec(src.slice(cursor));
      if (!nameMatch) continue;
      name = nameMatch[0];
      cursor = skipWhitespace(src, cursor + nameMatch[0].length);
    } else {
      continue;
    }

    if (!/^\\[A-Za-z@]+$/.test(name)) continue;

    let argCount = 0;
    if (src[cursor] === "[") {
      const argGroup = readBalancedGroup(src, cursor, "[", "]");
      if (!argGroup) continue;
      const parsed = Number.parseInt(argGroup.content.trim(), 10);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 9) {
        argCount = parsed;
      }
      cursor = skipWhitespace(src, argGroup.endIndex);
    }

    // Skip optional default value for first argument if present
    if (src[cursor] === "[") {
      const defaultGroup = readBalancedGroup(src, cursor, "[", "]");
      if (!defaultGroup) continue;
      cursor = skipWhitespace(src, defaultGroup.endIndex);
    }

    const bodyGroup = readBalancedGroup(src, cursor, "{", "}");
    if (!bodyGroup) continue;

    const def: LatexMacroDef = { name, argCount, body: bodyGroup.content };
    definitions.push(def);
    katexMacros[name] = bodyGroup.content;
    cmdRe.lastIndex = bodyGroup.endIndex;
  }

  return { definitions, katexMacros };
}

/**
 * Safely expands simple user-defined text macros (0-arg or `#1..#n`)
 * with a strict recursion depth guard.
 */
export function expandTextMacros(
  src: string,
  definitions: readonly LatexMacroDef[],
  maxDepth = 6,
): string {
  if (definitions.length === 0) return src;
  let current = src;

  for (let pass = 0; pass < maxDepth; pass++) {
    let changed = false;
    for (const def of definitions) {
      const escapedName = def.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(`${escapedName}(?![A-Za-z@])`, "g");
      let out = "";
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = pattern.exec(current)) !== null) {
        const start = match.index;
        let cursor = start + match[0].length;
        const args: string[] = [];
        let ok = true;

        for (let a = 0; a < def.argCount; a++) {
          cursor = skipWhitespace(current, cursor);
          const group = readBalancedGroup(current, cursor, "{", "}");
          if (!group) {
            ok = false;
            break;
          }
          args.push(group.content);
          cursor = group.endIndex;
        }

        if (!ok) continue;

        let expanded = def.body;
        for (let a = 0; a < args.length; a++) {
          expanded = expanded.replaceAll(`#${a + 1}`, args[a]);
        }

        // Consume empty `{}` right after a 0-arg macro (e.g. `\mybrand{}`)
        if (def.argCount === 0 && current.startsWith("{}", cursor)) {
          cursor += 2;
        }

        out += current.slice(lastIndex, start) + expanded;
        lastIndex = cursor;
        pattern.lastIndex = cursor;
        changed = true;
      }

      if (lastIndex > 0) {
        out += current.slice(lastIndex);
        current = out;
      }
    }
    if (!changed) break;
  }

  return current;
}

/**
 * Splits `src` by `delimiter` (e.g. `&` or `\\`) at brace/environment depth 0.
 * Prevents cutting inside nested `{...}` groups or `\begin{...}...\end{...}` blocks.
 */
export function splitTopLevel(src: string, delimiter: string): string[] {
  const parts: string[] = [];
  let braceDepth = 0;
  let envDepth = 0;
  let start = 0;

  for (let i = 0; i < src.length; i++) {
    if (braceDepth === 0 && envDepth === 0 && src.startsWith(delimiter, i)) {
      if (delimiter === "\\\\" || !isEscaped(src, i)) {
        parts.push(src.slice(start, i));
        i += delimiter.length - 1;
        start = i + 1;
        continue;
      }
    }

    const ch = src[i];
    if (ch === "\\") {
      if (src.startsWith("\\begin{", i)) {
        envDepth++;
        i += 6;
        continue;
      }
      if (src.startsWith("\\end{", i)) {
        envDepth = Math.max(0, envDepth - 1);
        i += 4;
        continue;
      }
      if (i + 1 < src.length) {
        i++; // Skip escaped char
        continue;
      }
    } else if (ch === "{") {
      braceDepth++;
    } else if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
    }
  }

  parts.push(src.slice(start));
  return parts;
}

/**
 * Finds the matching `\end{envName}` starting after `\begin{envName}`,
 * respecting nested environments of the same name.
 */
export function findMatchingEnvEnd(
  src: string,
  startIdx: number,
  envName: string,
): { bodyEnd: number; endIndex: number } | null {
  const escapedEnv = envName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tokenRe = new RegExp(`\\\\(begin|end)\\{${escapedEnv}\\}`, "g");
  tokenRe.lastIndex = startIdx;
  let depth = 1;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(src)) !== null) {
    if (isEscaped(src, match.index)) continue;
    if (match[1] === "begin") {
      depth++;
    } else {
      depth--;
      if (depth === 0) {
        return {
          bodyEnd: match.index,
          endIndex: match.index + match[0].length,
        };
      }
    }
  }

  return null;
}

/**
 * Generates URL-safe, duplicate-free heading anchor slugs.
 */
export function createHeadingSlugifier(): (rawText: string) => string {
  const counts = new Map<string, number>();
  return (rawText: string): string => {
    const base =
      rawText
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/<[^>]+>/g, "")
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-") || "section";

    const prev = counts.get(base) ?? 0;
    counts.set(base, prev + 1);
    return prev === 0 ? base : `${base}-${prev + 1}`;
  };
}
