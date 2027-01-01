/**
 * Lightweight, zero-dependency syntax tokenizer for Markdown preview code blocks.
 * Emits semantic `.md-tok-*` spans styled with theme CSS variables so Dark/Light
 * switches take effect immediately without re-tokenizing or adding bundle deps.
 */

export type CodeTokenKind =
  | "comment"
  | "string"
  | "keyword"
  | "type"
  | "fn"
  | "number"
  | "tag"
  | "attr"
  | "command"
  | "operator"
  | "plain";

export interface CodeToken {
  kind: CodeTokenKind;
  value: string;
}

const LANGUAGE_LABELS: Record<string, string> = {
  js: "JavaScript",
  jsx: "JSX",
  mjs: "JavaScript",
  cjs: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  tsx: "TSX",
  mts: "TypeScript",
  cts: "TypeScript",
  typescript: "TypeScript",
  py: "Python",
  python: "Python",
  html: "HTML",
  htm: "HTML",
  xml: "XML",
  svg: "SVG",
  css: "CSS",
  scss: "SCSS",
  less: "LESS",
  json: "JSON",
  jsonc: "JSONC",
  yml: "YAML",
  yaml: "YAML",
  sh: "Shell",
  bash: "Bash",
  zsh: "Zsh",
  shell: "Shell",
  sql: "SQL",
  tex: "LaTeX",
  latex: "LaTeX",
  go: "Go",
  rs: "Rust",
  rust: "Rust",
  c: "C",
  cpp: "C++",
  cs: "C#",
  java: "Java",
  md: "Markdown",
  markdown: "Markdown",
  diff: "Diff",
  tree: "File Tree",
  filetree: "File Tree",
  "file-tree": "File Tree",
  dir: "File Tree",
  directory: "File Tree",
  dirtree: "File Tree",
  text: "Text",
  txt: "Text",
};

/** Returns a readable display label for a fenced code block language tag. */
export function formatCodeLanguageLabel(lang: string): string {
  const normalized = lang.trim().toLowerCase();
  if (!normalized) return "Text";
  return LANGUAGE_LABELS[normalized] ?? normalized;
}

type LangFamily =
  | "js"
  | "python"
  | "markup"
  | "css"
  | "json"
  | "shell"
  | "sql"
  | "yaml"
  | "latex"
  | "diff"
  | "plain";

function resolveLangFamily(lang: string): LangFamily {
  const l = lang.trim().toLowerCase();
  if (
    [
      "js",
      "jsx",
      "mjs",
      "cjs",
      "javascript",
      "ts",
      "tsx",
      "mts",
      "cts",
      "typescript",
      "go",
      "rs",
      "rust",
      "c",
      "cpp",
      "cc",
      "h",
      "hpp",
      "cs",
      "java",
      "kt",
      "swift",
      "php",
    ].includes(l)
  ) {
    return "js";
  }
  if (["py", "python"].includes(l)) return "python";
  if (["html", "htm", "xml", "svg"].includes(l)) return "markup";
  if (["css", "scss", "less"].includes(l)) return "css";
  if (["json", "jsonc"].includes(l)) return "json";
  if (["sh", "bash", "zsh", "shell"].includes(l)) return "shell";
  if (["sql"].includes(l)) return "sql";
  if (["yml", "yaml"].includes(l)) return "yaml";
  if (["tex", "latex"].includes(l)) return "latex";
  if (["diff", "patch"].includes(l)) return "diff";
  return "plain";
}

interface TokenRule {
  kind: CodeTokenKind;
  pattern: RegExp;
}

const JS_KEYWORDS =
  "\\b(?:import|export|from|default|as|const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|extends|implements|interface|type|enum|namespace|public|private|protected|readonly|static|async|await|try|catch|finally|throw|typeof|instanceof|in|of|void|null|undefined|true|false|this|super|yield|delete|declare|satisfies|keyof|infer|fn|pub|struct|impl|trait|match|mut|func|package|defer|go|select|chan)\\b";

const JS_TYPES =
  "\\b(?:string|number|boolean|unknown|never|any|object|symbol|bigint|void|Promise|Array|Record|Map|Set|Partial|Required|Readonly|Pick|Omit|Date|RegExp|Error|HTMLElement|Element|Document|Window|React|int|float|double|char|bool|usize|isize|i32|i64|u32|u64|f64|String|Vec|Option|Result)\\b";

const PY_KEYWORDS =
  "\\b(?:def|class|return|if|elif|else|for|while|break|continue|import|from|as|pass|raise|try|except|finally|with|lambda|yield|global|nonlocal|assert|del|and|or|not|in|is|async|await|True|False|None|self|cls)\\b";

const SQL_KEYWORDS =
  "\\b(?:SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|ON|AS|GROUP|BY|ORDER|ASC|DESC|HAVING|LIMIT|OFFSET|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|VIEW|INDEX|PRIMARY|KEY|FOREIGN|REFERENCES|NOT|NULL|DEFAULT|UNIQUE|AND|OR|IN|IS|LIKE|BETWEEN|EXISTS|DISTINCT|UNION|ALL|CASE|WHEN|THEN|ELSE|END|COUNT|SUM|AVG|MIN|MAX)\\b";

const SHELL_KEYWORDS =
  "\\b(?:if|then|elif|else|fi|for|while|until|do|done|case|esac|in|function|return|exit|export|local|readonly|unset|source|alias|echo|printf|cd|ls|cp|mv|rm|mkdir|grep|rg|sed|awk|cat|curl|git|pnpm|npm|node|python|python3|docker)\\b";

const RULES_BY_FAMILY: Record<Exclude<LangFamily, "plain" | "markup" | "diff">, TokenRule[]> = {
  js: [
    { kind: "comment", pattern: /\/\/[^\n]*|\/\*[\s\S]*?\*\//y },
    { kind: "string", pattern: /`(?:\\[\s\S]|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y },
    { kind: "keyword", pattern: new RegExp(JS_KEYWORDS, "y") },
    { kind: "type", pattern: new RegExp(JS_TYPES, "y") },
    { kind: "number", pattern: /\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?n?)\b/y },
    { kind: "fn", pattern: /[A-Za-z_$][\w$]*(?=\s*\()/y },
    { kind: "operator", pattern: /=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|\.{3}|[+\-*/%=<>!&|^~?:]/y },
  ],
  python: [
    { kind: "comment", pattern: /#[^\n]*/y },
    { kind: "string", pattern: /(?:[rRbBuUfF]{1,2})?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/y },
    { kind: "keyword", pattern: new RegExp(PY_KEYWORDS, "y") },
    { kind: "attr", pattern: /@[A-Za-z_][\w.]*/y },
    { kind: "number", pattern: /\b(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?j?)\b/y },
    { kind: "fn", pattern: /[A-Za-z_]\w*(?=\s*\()/y },
    { kind: "operator", pattern: /==|!=|<=|>=|\/\/|\*\*|->|[+\-*/%=<>!&|^~]/y },
  ],
  css: [
    { kind: "comment", pattern: /\/\*[\s\S]*?\*\//y },
    { kind: "string", pattern: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y },
    { kind: "keyword", pattern: /@[a-zA-Z-]+|!important\b/y },
    { kind: "number", pattern: /#[0-9a-fA-F]{3,8}\b|-?\d+(?:\.\d+)?(?:px|rem|em|vh|vw|vmin|vmax|ch|ex|%|deg|rad|s|ms|fr)?\b/y },
    { kind: "attr", pattern: /--?[a-zA-Z_][\w-]*(?=\s*:)/y },
    { kind: "fn", pattern: /[a-zA-Z-]+(?=\s*\()/y },
    { kind: "tag", pattern: /[.#][a-zA-Z_][\w-]*/y },
  ],
  json: [
    { kind: "comment", pattern: /\/\/[^\n]*|\/\*[\s\S]*?\*\//y },
    { kind: "attr", pattern: /"(?:\\.|[^"\\\n])*"(?=\s*:)/y },
    { kind: "string", pattern: /"(?:\\.|[^"\\\n])*"/y },
    { kind: "keyword", pattern: /\b(?:true|false|null)\b/y },
    { kind: "number", pattern: /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y },
  ],
  shell: [
    { kind: "comment", pattern: /#[^\n]*/y },
    { kind: "string", pattern: /"(?:\\.|[^"\\])*"|'[^']*'/y },
    { kind: "attr", pattern: /\$(?:\{[^}]+\}|[A-Za-z_]\w*|[0-9@*#?$!-])/y },
    { kind: "keyword", pattern: new RegExp(SHELL_KEYWORDS, "y") },
    { kind: "number", pattern: /\b\d+(?:\.\d+)?\b/y },
    { kind: "operator", pattern: /&&|\|\||>>|<<|\||>|&|;/y },
  ],
  sql: [
    { kind: "comment", pattern: /--[^\n]*|\/\*[\s\S]*?\*\//y },
    { kind: "string", pattern: /'(?:''|[^'])*'/y },
    { kind: "keyword", pattern: new RegExp(SQL_KEYWORDS, "iy") },
    { kind: "number", pattern: /\b\d+(?:\.\d+)?\b/y },
    { kind: "operator", pattern: /<>|!=|<=|>=|[=<>+\-*/]/y },
  ],
  yaml: [
    { kind: "comment", pattern: /#[^\n]*/y },
    { kind: "string", pattern: /"(?:\\.|[^"\\\n])*"|'(?:''|[^'\n])*'/y },
    { kind: "attr", pattern: /^[ \t-]*[A-Za-z0-9_.-]+(?=\s*:)/my },
    { kind: "keyword", pattern: /\b(?:true|false|null|yes|no)\b/iy },
    { kind: "number", pattern: /-?\d+(?:\.\d+)?\b/y },
  ],
  latex: [
    { kind: "comment", pattern: /%[^\n]*/y },
    { kind: "command", pattern: /\\[A-Za-z@]+\*?|\\[^A-Za-z\s]/y },
    { kind: "operator", pattern: /[${}&^_~]/y },
    { kind: "number", pattern: /\b\d+(?:\.\d+)?\b/y },
  ],
};

function pushToken(tokens: CodeToken[], kind: CodeTokenKind, value: string): void {
  if (!value) return;
  const last = tokens[tokens.length - 1];
  if (last && last.kind === kind) {
    last.value += value;
  } else {
    tokens.push({ kind, value });
  }
}

function tokenizeByRules(code: string, rules: TokenRule[]): CodeToken[] {
  const tokens: CodeToken[] = [];
  let pos = 0;

  while (pos < code.length) {
    let matched = false;
    for (const rule of rules) {
      rule.pattern.lastIndex = pos;
      const m = rule.pattern.exec(code);
      if (m && m[0].length > 0) {
        pushToken(tokens, rule.kind, m[0]);
        pos += m[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      // Consume runs of unmatched plain characters up to the next candidate trigger
      const next = code[pos];
      pushToken(tokens, "plain", next);
      pos += 1;
    }
  }

  return tokens;
}

function tokenizeMarkup(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const commentRe = /<!--[\s\S]*?-->/y;
  const tagRe = /<\/?[A-Za-z][\w:-]*/y;
  const attrRe = /\s+[A-Za-z_:][\w.:-]*(?=\s*=)/y;
  const strRe = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/y;
  const closeRe = /\/?>/y;

  let pos = 0;
  let inTag = false;

  while (pos < code.length) {
    commentRe.lastIndex = pos;
    const cm = commentRe.exec(code);
    if (cm) {
      pushToken(tokens, "comment", cm[0]);
      pos += cm[0].length;
      continue;
    }

    if (!inTag) {
      tagRe.lastIndex = pos;
      const tm = tagRe.exec(code);
      if (tm) {
        pushToken(tokens, "tag", tm[0]);
        pos += tm[0].length;
        inTag = true;
        continue;
      }
      pushToken(tokens, "plain", code[pos]);
      pos += 1;
      continue;
    }

    closeRe.lastIndex = pos;
    const clm = closeRe.exec(code);
    if (clm) {
      pushToken(tokens, "tag", clm[0]);
      pos += clm[0].length;
      inTag = false;
      continue;
    }

    strRe.lastIndex = pos;
    const sm = strRe.exec(code);
    if (sm) {
      pushToken(tokens, "string", sm[0]);
      pos += sm[0].length;
      continue;
    }

    attrRe.lastIndex = pos;
    const am = attrRe.exec(code);
    if (am) {
      const leadLen = am[0].length - am[0].trimStart().length;
      if (leadLen > 0) pushToken(tokens, "plain", am[0].slice(0, leadLen));
      pushToken(tokens, "attr", am[0].slice(leadLen));
      pos += am[0].length;
      continue;
    }

    pushToken(tokens, "plain", code[pos]);
    pos += 1;
  }

  return tokens;
}

function tokenizeDiff(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  const lines = code.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const suffix = i < lines.length - 1 ? "\n" : "";
    if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("@@")) {
      pushToken(tokens, "keyword", line + suffix);
    } else if (line.startsWith("+")) {
      pushToken(tokens, "string", line + suffix);
    } else if (line.startsWith("-")) {
      pushToken(tokens, "tag", line + suffix);
    } else {
      pushToken(tokens, "plain", line + suffix);
    }
  }
  return tokens;
}

/**
 * Tokenizes source code into semantic spans for safe DOM rendering.
 */
export function tokenizeCode(code: string, lang: string): CodeToken[] {
  if (!code) return [];
  const family = resolveLangFamily(lang);
  if (family === "plain") {
    return [{ kind: "plain", value: code }];
  }
  if (family === "markup") {
    return tokenizeMarkup(code);
  }
  if (family === "diff") {
    return tokenizeDiff(code);
  }
  return tokenizeByRules(code, RULES_BY_FAMILY[family]);
}

/**
 * Applies syntax highlighting safely to a `<code>` element using DOM text nodes
 * (never injects untrusted HTML). Returns true if highlighting tokens were applied.
 */
export function highlightCodeElement(codeEl: HTMLElement, lang: string): boolean {
  const family = resolveLangFamily(lang);
  if (family === "plain") return false;

  const rawText = codeEl.textContent ?? "";
  if (!rawText) return false;

  const tokens = tokenizeCode(rawText, lang);
  const frag = document.createDocumentFragment();
  for (const tok of tokens) {
    if (tok.kind === "plain") {
      frag.appendChild(document.createTextNode(tok.value));
    } else {
      const span = document.createElement("span");
      span.className = `md-tok-${tok.kind}`;
      span.textContent = tok.value;
      frag.appendChild(span);
    }
  }
  codeEl.replaceChildren(frag);
  codeEl.dataset.highlighted = "true";
  return true;
}
