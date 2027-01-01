export interface RewriteInteractiveCallsResult {
  code: string;
  rewrittenCount: number;
  hasNonAsyncDialogCall: boolean;
}

const DIALOG_FUNCTIONS = new Set(["prompt", "confirm", "alert"]);

const NON_METHOD_KEYWORDS = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "with",
  "try",
  "finally",
  "else",
  "do",
  "return",
  "throw",
  "new",
  "class",
]);

const REGEX_PRECEDING_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "delete",
  "void",
  "typeof",
  "yield",
  "await",
  "in",
  "of",
  "instanceof",
  "new",
  "else",
  "do",
]);

const DECL_SKIP_KEYWORDS = new Set([
  "function",
  "class",
  "const",
  "let",
  "var",
  "new",
  "typeof",
  "await",
  "export",
  "import",
]);

interface Token {
  type: "ident" | "punct" | "other";
  value: string;
  start: number;
  end: number;
}

interface BraceFrame {
  kind: "block" | "fn" | "template-expr";
  isAsync?: boolean;
}

interface ConciseArrowFrame {
  isAsync: boolean;
  parenDepth: number;
  bracketDepth: number;
  braceDepth: number;
}

function isIdentStart(ch: string): boolean {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    ch === "_" ||
    ch === "$"
  );
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= "0" && ch <= "9");
}

function canStartRegex(prev: Token | null): boolean {
  if (!prev) return true;
  if (prev.type === "ident") {
    return REGEX_PRECEDING_KEYWORDS.has(prev.value);
  }
  if (prev.type === "punct") {
    return !(")]}".includes(prev.value) || prev.value === "++" || prev.value === "--");
  }
  return false;
}

function skipWhitespaceAndComments(code: string, start: number): number {
  let i = start;
  const len = code.length;
  while (i < len) {
    const ch = code[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }
    if (ch === "/" && code[i + 1] === "/") {
      i += 2;
      while (i < len && code[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      while (i < len && !(code[i] === "*" && code[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    break;
  }
  return i;
}

/**
 * Finds the index immediately after the matching closing parenthesis for `(` at `openIdx`.
 * Respects nested parens, strings, comments, regexes, and template literals.
 */
function findMatchingParen(code: string, openIdx: number): number {
  let depth = 0;
  let i = openIdx;
  const len = code.length;
  let prevToken: Token | null = null;
  const templateBraceDepths: number[] = [];
  let braceDepth = 0;

  while (i < len) {
    const ch = code[i];

    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }

    if (ch === "/" && code[i + 1] === "/") {
      i += 2;
      while (i < len && code[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      while (i < len && !(code[i] === "*" && code[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    if (ch === "'" || ch === '"') {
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
      prevToken = { type: "other", value: quote, start: i, end: i };
      continue;
    }

    if (ch === "`") {
      i += 1;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === "$" && code[i + 1] === "{") {
          templateBraceDepths.push(braceDepth);
          braceDepth += 1;
          i += 2;
          prevToken = { type: "punct", value: "${", start: i - 2, end: i };
          break;
        }
        if (code[i] === "`") {
          i += 1;
          prevToken = { type: "other", value: "`", start: i, end: i };
          break;
        }
        i += 1;
      }
      continue;
    }

    if (ch === "/" && canStartRegex(prevToken)) {
      i += 1;
      let inClass = false;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === "[") {
          inClass = true;
          i += 1;
          continue;
        }
        if (code[i] === "]") {
          inClass = false;
          i += 1;
          continue;
        }
        if (code[i] === "/" && !inClass) {
          i += 1;
          while (i < len && isIdentStart(code[i])) i += 1;
          break;
        }
        i += 1;
      }
      prevToken = { type: "other", value: "/", start: i, end: i };
      continue;
    }

    if (ch === "{") {
      braceDepth += 1;
      i += 1;
      prevToken = { type: "punct", value: "{", start: i - 1, end: i };
      continue;
    }
    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      if (
        templateBraceDepths.length > 0 &&
        templateBraceDepths[templateBraceDepths.length - 1] === braceDepth
      ) {
        templateBraceDepths.pop();
        i += 1;
        // Continue scanning rest of template literal
        while (i < len) {
          if (code[i] === "\\") {
            i += 2;
            continue;
          }
          if (code[i] === "$" && code[i + 1] === "{") {
            templateBraceDepths.push(braceDepth);
            braceDepth += 1;
            i += 2;
            prevToken = { type: "punct", value: "${", start: i - 2, end: i };
            break;
          }
          if (code[i] === "`") {
            i += 1;
            prevToken = { type: "other", value: "`", start: i, end: i };
            break;
          }
          i += 1;
        }
        continue;
      }
      i += 1;
      prevToken = { type: "punct", value: "}", start: i - 1, end: i };
      continue;
    }

    if (ch === "(") {
      depth += 1;
      i += 1;
      prevToken = { type: "punct", value: "(", start: i - 1, end: i };
      continue;
    }
    if (ch === ")") {
      depth -= 1;
      i += 1;
      if (depth === 0) return i;
      prevToken = { type: "punct", value: ")", start: i - 1, end: i };
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isIdentPart(code[i])) i += 1;
      prevToken = {
        type: "ident",
        value: code.slice(start, i),
        start,
        end: i,
      };
      continue;
    }

    prevToken = { type: "punct", value: ch, start: i, end: i + 1 };
    i += 1;
  }

  return -1;
}

/**
 * Checks whether the previous token before a newline could trigger JS ASI ambiguity
 * if the next statement begins with `(`.
 */
function needsLeadingSemicolon(code: string, callStart: number, prevToken: Token | null): boolean {
  if (!prevToken) return false;
  const between = code.slice(prevToken.end, callStart);
  if (!between.includes("\n") && !between.includes("\r")) return false;
  if (prevToken.type === "punct") {
    return ")".includes(prevToken.value) || "]".includes(prevToken.value) || prevToken.value === "++" || prevToken.value === "--";
  }
  if (prevToken.type === "other") return true;
  if (prevToken.type === "ident") {
    return !REGEX_PRECEDING_KEYWORDS.has(prevToken.value);
  }
  return false;
}

function collectShadowedDialogNames(code: string): Set<string> {
  const shadowed = new Set<string>();
  const declRegex = /\b(?:const|let|var|function|class)\s+(prompt|confirm|alert)\b/g;
  // Strip comments and string literals roughly before scanning declarations
  const stripped = code
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');

  let match: RegExpExecArray | null;
  while ((match = declRegex.exec(stripped)) !== null) {
    shadowed.add(match[1]);
  }
  return shadowed;
}

/**
 * Safely rewrites top-level and async-scoped calls to prompt(), confirm(), alert()
 * into await-ed calls for environments without SharedArrayBuffer / Atomics.wait.
 *
 * - Skips comments, strings, regexes, property accesses (obj.prompt), declarations,
 *   already-awaited calls, and shadowed user identifiers.
 * - Handles template literal expressions (`${prompt("x")}`) recursively.
 * - Leaves sync-function calls untouched (avoiding SyntaxErrors) and reports them
 *   via `hasNonAsyncDialogCall`.
 */
export function rewriteInteractiveCalls(
  code: string,
): RewriteInteractiveCallsResult {
  const shadowed = collectShadowedDialogNames(code);
  const edits: Array<{ start: number; end: number; replacement: string }> = [];
  let hasNonAsyncDialogCall = false;

  const fnScopeStack: boolean[] = [true]; // Top-level executes inside an async wrapper function
  const braceStack: BraceFrame[] = [];
  const conciseArrows: ConciseArrowFrame[] = [];

  // Track recent tokens for function / arrow async detection
  const recent: Token[] = [];
  const pushRecent = (tok: Token) => {
    recent.push(tok);
    if (recent.length > 16) recent.shift();
  };

  let pendingFnBodyAsync: boolean | null = null;
  let pendingArrowAsync: boolean | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;

  // Map parenDepth -> whether the `(` was preceded by `async` (e.g. `async (x) =>`)
  const parenMetaStack: Array<{
    asyncBefore: boolean;
    fnHeaderAsync: boolean | null;
    fnHeader: boolean;
  }> = [];

  const isCurrentScopeAsync = (): boolean => {
    if (conciseArrows.length > 0) {
      return conciseArrows[conciseArrows.length - 1].isAsync;
    }
    return fnScopeStack[fnScopeStack.length - 1];
  };

  const popEndedConciseArrows = (delim: string) => {
    while (conciseArrows.length > 0) {
      const top = conciseArrows[conciseArrows.length - 1];
      const atSameDepth =
        parenDepth <= top.parenDepth &&
        bracketDepth <= top.bracketDepth &&
        braceStack.length <= top.braceDepth;
      const underDepth =
        parenDepth < top.parenDepth ||
        bracketDepth < top.bracketDepth ||
        braceStack.length < top.braceDepth;

      if (underDepth) {
        conciseArrows.pop();
        continue;
      }
      if (atSameDepth && (delim === "," || delim === ";")) {
        conciseArrows.pop();
        continue;
      }
      break;
    }
  };

  let i = 0;
  const len = code.length;
  let prevToken: Token | null = null;

  const scanTemplateChunk = (): void => {
    while (i < len) {
      if (code[i] === "\\") {
        i += 2;
        continue;
      }
      if (code[i] === "$" && code[i + 1] === "{") {
        braceStack.push({ kind: "template-expr" });
        const tok: Token = { type: "punct", value: "${", start: i, end: i + 2 };
        prevToken = tok;
        pushRecent(tok);
        i += 2;
        return;
      }
      if (code[i] === "`") {
        const tok: Token = { type: "other", value: "`", start: i, end: i + 1 };
        prevToken = tok;
        pushRecent(tok);
        i += 1;
        return;
      }
      i += 1;
    }
  };

  while (i < len) {
    const ch = code[i];

    // Whitespace
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i += 1;
      continue;
    }

    // Comments
    if (ch === "/" && code[i + 1] === "/") {
      i += 2;
      while (i < len && code[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      while (i < len && !(code[i] === "*" && code[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }

    // Strings
    if (ch === "'" || ch === '"') {
      const start = i;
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
      const tok: Token = { type: "other", value: quote, start, end: i };
      // Detect single-parameter arrow `async x => ...` vs `x => ...`
      const afterId = skipWhitespaceAndComments(code, i);
      if (code[afterId] === "=" && code[afterId + 1] === ">") {
        pendingArrowAsync =
          prevToken?.type === "ident" && prevToken.value === "async";
      }

      prevToken = tok;
      pushRecent(tok);
      continue;
    }

    // Template literal start
    if (ch === "`") {
      i += 1;
      scanTemplateChunk();
      continue;
    }

    // Regex literal
    if (ch === "/" && canStartRegex(prevToken)) {
      const start = i;
      i += 1;
      let inClass = false;
      while (i < len) {
        if (code[i] === "\\") {
          i += 2;
          continue;
        }
        if (code[i] === "[") {
          inClass = true;
          i += 1;
          continue;
        }
        if (code[i] === "]") {
          inClass = false;
          i += 1;
          continue;
        }
        if (code[i] === "/" && !inClass) {
          i += 1;
          while (i < len && isIdentStart(code[i])) i += 1;
          break;
        }
        i += 1;
      }
      const tok: Token = { type: "other", value: "/", start, end: i };
      // Detect single-parameter arrow `async x => ...` vs `x => ...`
      const afterId = skipWhitespaceAndComments(code, i);
      if (code[afterId] === "=" && code[afterId + 1] === ">") {
        pendingArrowAsync =
          prevToken?.type === "ident" && prevToken.value === "async";
      }

      prevToken = tok;
      pushRecent(tok);
      continue;
    }

    // Numeric literal
    if (ch >= "0" && ch <= "9") {
      const start = i;
      i += 1;
      while (i < len && (isIdentPart(code[i]) || code[i] === ".")) i += 1;
      const tok: Token = { type: "other", value: code.slice(start, i), start, end: i };
      // Detect single-parameter arrow `async x => ...` vs `x => ...`
      const afterId = skipWhitespaceAndComments(code, i);
      if (code[afterId] === "=" && code[afterId + 1] === ">") {
        pendingArrowAsync =
          prevToken?.type === "ident" && prevToken.value === "async";
      }

      prevToken = tok;
      pushRecent(tok);
      continue;
    }

    // Arrow operator =>
    if (ch === "=" && code[i + 1] === ">") {
      const tok: Token = { type: "punct", value: "=>", start: i, end: i + 2 };
      const afterArrow = skipWhitespaceAndComments(code, i + 2);
      const isAsync = pendingArrowAsync === true;
      pendingArrowAsync = null;
      if (code[afterArrow] === "{") {
        pendingFnBodyAsync = isAsync;
      } else {
        conciseArrows.push({
          isAsync,
          parenDepth,
          bracketDepth,
          braceDepth: braceStack.length,
        });
      }
      prevToken = tok;
      pushRecent(tok);
      i += 2;
      continue;
    }

    // Optional chaining ?.
    if (ch === "?" && code[i + 1] === "." && !(code[i + 2] >= "0" && code[i + 2] <= "9")) {
      const tok: Token = { type: "punct", value: "?.", start: i, end: i + 2 };
      prevToken = tok;
      pushRecent(tok);
      i += 2;
      continue;
    }

    // Multi-char ++ / --
    if ((ch === "+" && code[i + 1] === "+") || (ch === "-" && code[i + 1] === "-")) {
      const val = code.slice(i, i + 2);
      const tok: Token = { type: "punct", value: val, start: i, end: i + 2 };
      prevToken = tok;
      pushRecent(tok);
      i += 2;
      continue;
    }

    // Identifiers & keywords
    if (isIdentStart(ch)) {
      const start = i;
      i += 1;
      while (i < len && isIdentPart(code[i])) i += 1;
      const value = code.slice(start, i);
      const tok: Token = { type: "ident", value, start, end: i };

      // Check if this is an un-awaited call to prompt / confirm / alert
      if (DIALOG_FUNCTIONS.has(value) && !shadowed.has(value)) {
        const afterIdent = skipWhitespaceAndComments(code, i);
        const isCall = code[afterIdent] === "(";
        const isMemberAccess =
          prevToken?.type === "punct" &&
          (prevToken.value === "." || prevToken.value === "?.");
        const isSkippedPrev =
          prevToken?.type === "ident" && DECL_SKIP_KEYWORDS.has(prevToken.value);

        if (isCall && !isMemberAccess && !isSkippedPrev) {
          const afterParen = findMatchingParen(code, afterIdent);
          if (afterParen !== -1) {
            const nextIdx = skipWhitespaceAndComments(code, afterParen);
            const nextCh = code[nextIdx];
            // Skip method definitions like `prompt(msg) { ... }`
            const isMethodDef = nextCh === "{";
            // Check if followed by `=>` (unlikely, but safe)
            const isArrow = nextCh === "=" && code[nextIdx + 1] === ">";

            if (!isMethodDef && !isArrow) {
              if (isCurrentScopeAsync()) {
                const callEnd = afterParen;
                const needsParens =
                  nextCh === "." ||
                  nextCh === "[" ||
                  (nextCh === "?" && code[nextIdx + 1] === ".");

                if (needsParens) {
                  const prefix = needsLeadingSemicolon(code, start, prevToken)
                    ? ";"
                    : "";
                  edits.push({
                    start,
                    end: start + value.length,
                    replacement: `${prefix}(await ${value}`,
                  });
                  edits.push({
                    start: callEnd,
                    end: callEnd,
                    replacement: ")",
                  });
                } else {
                  edits.push({
                    start,
                    end: start + value.length,
                    replacement: `await ${value}`,
                  });
                }
              } else if (value !== "alert") {
                hasNonAsyncDialogCall = true;
              }
            }
          }
        }
      }

      // Detect single-parameter arrow `async x => ...` vs `x => ...`
      const afterId = skipWhitespaceAndComments(code, i);
      if (code[afterId] === "=" && code[afterId + 1] === ">") {
        pendingArrowAsync =
          prevToken?.type === "ident" && prevToken.value === "async";
      }

      prevToken = tok;
      pushRecent(tok);
      continue;
    }

    // Brackets & parens
    if (ch === "(") {
      let asyncBefore = false;
      let fnHeader = false;
      let fnHeaderAsync: boolean | null = null;

      if (prevToken?.type === "ident") {
        if (prevToken.value === "async") {
          asyncBefore = true;
        } else if (prevToken.value === "function") {
          fnHeader = true;
          const beforeFn = recent.length >= 2 ? recent[recent.length - 2] : null;
          fnHeaderAsync = beforeFn?.type === "ident" && beforeFn.value === "async";
        } else if (
          prevToken.value === "*" &&
          recent.length >= 2 &&
          recent[recent.length - 2]?.value === "function"
        ) {
          fnHeader = true;
        } else if (!NON_METHOD_KEYWORDS.has(prevToken.value)) {
          // Possible named function declaration: `function foo(...)` or `async function foo(...)`
          const beforeName = recent.length >= 2 ? recent[recent.length - 2] : null;
          const beforeFn = recent.length >= 3 ? recent[recent.length - 3] : null;
          if (beforeName?.type === "ident" && beforeName.value === "function") {
            fnHeader = true;
            fnHeaderAsync =
              beforeFn?.type === "ident" && beforeFn.value === "async";
          } else if (beforeName?.type === "ident" && beforeName.value === "async") {
            // Object/class async method: `async foo(...) {`
            fnHeader = true;
            fnHeaderAsync = true;
          } else if (
            beforeName?.type === "punct" &&
            (beforeName.value === "{" ||
              beforeName.value === "," ||
              beforeName.value === ";")
          ) {
            // Possible object/class sync method: `foo(...) {`
            fnHeader = true;
            fnHeaderAsync = false;
          }
        }
      } else if (prevToken?.type === "punct" && prevToken.value === "*") {
        // Generator function `function* foo(...)`
        fnHeader = true;
        const idx = recent.findIndex((t) => t.value === "function");
        const beforeFn = idx > 0 ? recent[idx - 1] : null;
        fnHeaderAsync = beforeFn?.type === "ident" && beforeFn.value === "async";
      }

      parenMetaStack.push({ asyncBefore, fnHeader, fnHeaderAsync });
      parenDepth += 1;
      const tok: Token = { type: "punct", value: "(", start: i, end: i + 1 };
      prevToken = tok;
      pushRecent(tok);
      i += 1;
      continue;
    }

    if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      popEndedConciseArrows(")");
      const meta = parenMetaStack.pop();
      const afterClose = skipWhitespaceAndComments(code, i + 1);

      if (code[afterClose] === "=" && code[afterClose + 1] === ">") {
        pendingArrowAsync = Boolean(meta?.asyncBefore);
      } else if (code[afterClose] === "{" && meta?.fnHeader) {
        pendingFnBodyAsync = Boolean(meta.fnHeaderAsync);
      }

      const tok: Token = { type: "punct", value: ")", start: i, end: i + 1 };
      prevToken = tok;
      pushRecent(tok);
      i += 1;
      continue;
    }

    if (ch === "[") {
      bracketDepth += 1;
      const tok: Token = { type: "punct", value: "[", start: i, end: i + 1 };
      prevToken = tok;
      pushRecent(tok);
      i += 1;
      continue;
    }

    if (ch === "]") {
      bracketDepth = Math.max(0, bracketDepth - 1);
      popEndedConciseArrows("]");
      const tok: Token = { type: "punct", value: "]", start: i, end: i + 1 };
      prevToken = tok;
      pushRecent(tok);
      i += 1;
      continue;
    }

    if (ch === "{") {
      if (pendingFnBodyAsync !== null) {
        braceStack.push({ kind: "fn", isAsync: pendingFnBodyAsync });
        fnScopeStack.push(pendingFnBodyAsync);
        pendingFnBodyAsync = null;
      } else {
        braceStack.push({ kind: "block" });
      }
      const tok: Token = { type: "punct", value: "{", start: i, end: i + 1 };
      prevToken = tok;
      pushRecent(tok);
      i += 1;
      continue;
    }

    if (ch === "}") {
      const frame = braceStack.pop();
      if (frame?.kind === "fn" && fnScopeStack.length > 1) {
        fnScopeStack.pop();
      }
      popEndedConciseArrows("}");
      if (frame?.kind === "template-expr") {
        i += 1;
        scanTemplateChunk();
        continue;
      }
      const tok: Token = { type: "punct", value: "}", start: i, end: i + 1 };
      prevToken = tok;
      pushRecent(tok);
      i += 1;
      continue;
    }

    if (ch === "," || ch === ";") {
      popEndedConciseArrows(ch);
    }

    const tok: Token = { type: "punct", value: ch, start: i, end: i + 1 };
    prevToken = tok;
    pushRecent(tok);
    i += 1;
  }

  if (edits.length === 0) {
    return { code, rewrittenCount: 0, hasNonAsyncDialogCall };
  }

  // Apply edits in order (sorted by start ascending, insertions at same index preserve order)
  edits.sort((a, b) => a.start - b.start || a.end - b.end);

  let result = "";
  let cursor = 0;
  for (const edit of edits) {
    if (edit.start < cursor) continue;
    result += code.slice(cursor, edit.start) + edit.replacement;
    cursor = edit.end;
  }
  result += code.slice(cursor);

  return {
    code: result,
    rewrittenCount: edits.filter((e) => e.replacement.includes("await ")).length,
    hasNonAsyncDialogCall,
  };
}
