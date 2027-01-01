export interface RewritePythonInputResult {
  code: string;
  rewrittenCount: number;
  hasSyncDefInputCall: boolean;
}

const SKIP_PREV_WORDS = new Set(["def", "class", "await", "import", "from"]);

function isIdentStart(ch: string): boolean {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    ch === "_"
  );
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function isInputShadowed(code: string): boolean {
  const stripped = code
    .replace(/#[^\n]*/g, "")
    .replace(/"""[\s\S]*?"""/g, '""')
    .replace(/'''[\s\S]*?'''/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, "''");
  return /\bdef\s+input\s*\(/.test(stripped) || /^\s*input\s*=/m.test(stripped);
}

/**
 * Safely rewrites top-level and `async def` Python `input(...)` calls into
 * `await __scripta_input__(...)` so Pyodide's `runPythonAsync` can await
 * Scripta's GlobalDialogHost prompt modal with the real prompt message.
 *
 * - Skips comments, single/double/triple-quoted strings, `obj.input(...)`,
 *   already-awaited calls, and shadowed `def input` / `input = ...`.
 * - Tracks indentation-based `def` vs `async def` scopes and leaves calls
 *   inside synchronous `def` untouched (flagging `hasSyncDefInputCall`).
 */
export function rewritePythonInputCalls(
  code: string,
  helperName = "__scripta_input__",
): RewritePythonInputResult {
  if (isInputShadowed(code)) {
    return { code, rewrittenCount: 0, hasSyncDefInputCall: false };
  }

  const edits: Array<{ start: number; end: number; replacement: string }> = [];
  let hasSyncDefInputCall = false;

  // Stack of enclosing function scopes: top-level is async (runPythonAsync)
  const scopeStack: Array<{ indent: number; isAsync: boolean }> = [
    { indent: -1, isAsync: true },
  ];

  const isCurrentScopeAsync = () =>
    scopeStack[scopeStack.length - 1].isAsync;

  const len = code.length;
  let i = 0;
  let lineStart = true;
  let currentIndent = 0;
  let parenDepth = 0;
  let prevWord: string | null = null;
  let prevNonSpaceChar: string | null = null;

  while (i < len) {
    const ch = code[i];

    // Newline resets line tracking
    if (ch === "\n") {
      i += 1;
      if (parenDepth === 0) {
        lineStart = true;
        currentIndent = 0;
      }
      prevWord = null;
      prevNonSpaceChar = null;
      continue;
    }

    // Track leading indentation on logical lines
    if (lineStart && (ch === " " || ch === "\t")) {
      currentIndent += ch === "\t" ? 4 : 1;
      i += 1;
      continue;
    }

    // Line comment
    if (ch === "#") {
      while (i < len && code[i] !== "\n") i += 1;
      continue;
    }

    // First non-whitespace, non-comment char on a top-level statement line pops ended scopes
    if (lineStart && parenDepth === 0) {
      while (
        scopeStack.length > 1 &&
        currentIndent <= scopeStack[scopeStack.length - 1].indent
      ) {
        scopeStack.pop();
      }
      lineStart = false;
    }

    // Whitespace inside line
    if (ch === " " || ch === "\t" || ch === "\r") {
      i += 1;
      continue;
    }

    // Triple-quoted strings
    if (
      (ch === '"' && code[i + 1] === '"' && code[i + 2] === '"') ||
      (ch === "'" && code[i + 1] === "'" && code[i + 2] === "'")
    ) {
      const quote = code.slice(i, i + 3);
      i += 3;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code.slice(i, i + 3) === quote) {
          i += 3;
          break;
        }
        i += 1;
      }
      prevWord = null;
      prevNonSpaceChar = quote[0];
      continue;
    }

    // Single / double quoted strings
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      prevWord = null;
      prevNonSpaceChar = quote;
      continue;
    }

    if (ch === "(" || ch === "[" || ch === "{") {
      parenDepth += 1;
      prevWord = null;
      prevNonSpaceChar = ch;
      i += 1;
      continue;
    }

    if (ch === ")" || ch === "]" || ch === "}") {
      parenDepth = Math.max(0, parenDepth - 1);
      prevWord = null;
      prevNonSpaceChar = ch;
      i += 1;
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isIdentPart(code[i])) i += 1;
      const word = code.slice(start, i);

      // Detect `def name(` and `async def name(`
      if (word === "def" && parenDepth === 0) {
        scopeStack.push({
          indent: currentIndent,
          isAsync: prevWord === "async",
        });
      } else if (word === "input") {
        let j = i;
        while (j < len && (code[j] === " " || code[j] === "\t")) j += 1;
        const isCall = code[j] === "(";
        const isMember = prevNonSpaceChar === ".";
        const isSkippedPrev = prevWord !== null && SKIP_PREV_WORDS.has(prevWord);

        if (isCall && !isMember && !isSkippedPrev) {
          if (isCurrentScopeAsync()) {
            edits.push({
              start,
              end: i,
              replacement: `await ${helperName}`,
            });
          } else {
            hasSyncDefInputCall = true;
          }
        }
      }

      prevWord = word;
      prevNonSpaceChar = word[word.length - 1];
      continue;
    }

    prevWord = null;
    prevNonSpaceChar = ch;
    i += 1;
  }

  if (edits.length === 0) {
    return { code, rewrittenCount: 0, hasSyncDefInputCall };
  }

  let result = "";
  let cursor = 0;
  for (const edit of edits) {
    result += code.slice(cursor, edit.start) + edit.replacement;
    cursor = edit.end;
  }
  result += code.slice(cursor);

  return {
    code: result,
    rewrittenCount: edits.length,
    hasSyncDefInputCall,
  };
}
