import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { jsonLanguage } from "@codemirror/lang-json";

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export type JsonPathSegment = string | number;

/**
 * Formats a single key or array index segment into JSONPath notation.
 */
export function formatJsonPathSegment(segment: JsonPathSegment): string {
  if (typeof segment === "number") {
    return `[${segment}]`;
  }
  if (IDENTIFIER_RE.test(segment)) {
    return `.${segment}`;
  }
  return `[${JSON.stringify(segment)}]`;
}

/**
 * Formats a sequence of path segments into a full JSONPath expression starting with "$".
 */
export function formatJsonPath(segments: readonly JsonPathSegment[]): string {
  let out = "$";
  for (const seg of segments) {
    out += formatJsonPathSegment(seg);
  }
  return out;
}

/**
 * Parses a JSONPath string (e.g. `$.languages[1].meta["my-key"]`) into segments.
 */
export function parseJsonPath(path: string): JsonPathSegment[] | null {
  if (!path.startsWith("$")) return null;
  const segments: JsonPathSegment[] = [];
  let i = 1;

  while (i < path.length) {
    const ch = path[i];
    if (ch === ".") {
      i += 1;
      let end = i;
      while (end < path.length && path[end] !== "." && path[end] !== "[") {
        end += 1;
      }
      if (end === i) return null;
      segments.push(path.slice(i, end));
      i = end;
    } else if (ch === "[") {
      i += 1;
      if (path[i] === '"') {
        const start = i;
        i += 1;
        while (i < path.length) {
          if (path[i] === "\\") {
            i += 2;
            continue;
          }
          if (path[i] === '"') {
            i += 1;
            break;
          }
          i += 1;
        }
        try {
          segments.push(JSON.parse(path.slice(start, i)) as string);
        } catch {
          return null;
        }
        if (path[i] !== "]") return null;
        i += 1;
      } else {
        const close = path.indexOf("]", i);
        if (close === -1) return null;
        const num = Number(path.slice(i, close));
        if (!Number.isInteger(num) || num < 0) return null;
        segments.push(num);
        i = close + 1;
      }
    } else {
      return null;
    }
  }

  return segments;
}

function unquoteJsonString(raw: string): string {
  try {
    return JSON.parse(raw) as string;
  } catch {
    return raw.replace(/^"|"$/g, "");
  }
}

function getArrayElementIndex(
  arrayNode: ReturnType<ReturnType<typeof syntaxTree>["resolveInner"]>,
  targetChildFrom: number,
  targetChildTo: number,
): number {
  let idx = 0;
  let child = arrayNode.firstChild;
  while (child) {
    if (
      child.name !== "[" &&
      child.name !== "]" &&
      child.name !== "," &&
      child.name !== "⚠"
    ) {
      if (child.from <= targetChildFrom && child.to >= targetChildTo) {
        return idx;
      }
      idx += 1;
    }
    child = child.nextSibling;
  }
  return -1;
}

/**
 * Computes the JSONPath at the given CodeMirror caret position in O(depth) time
 * using Lezer's incremental syntax tree (works even on partially edited JSON).
 */
export function getJsonPathAtPosition(
  state: EditorState,
  pos: number,
): string | null {
  const tree = syntaxTree(state);
  if (tree.length === 0) return null;

  let node: ReturnType<typeof tree.resolveInner> | null = tree.resolveInner(
    pos,
    -1,
  );
  // If sitting right at start of a token inside empty whitespace, try forward side
  if (node.name === "JsonText" && pos < state.doc.length) {
    node = tree.resolveInner(pos, 1);
  }

  const segments: JsonPathSegment[] = [];
  let prev: typeof node = node;
  let cur: typeof node | null = node;

  while (cur) {
    if (cur.name === "Property") {
      const propNameNode = cur.getChild("PropertyName");
      if (propNameNode) {
        const rawKey = state.doc.sliceString(propNameNode.from, propNameNode.to);
        segments.push(unquoteJsonString(rawKey));
      }
    } else if (cur.name === "Array" && prev !== cur) {
      const idx = getArrayElementIndex(cur, prev.from, prev.to);
      if (idx >= 0) {
        segments.push(idx);
      }
    }
    prev = cur;
    cur = cur.parent;
  }

  if (segments.length === 0) {
    return null;
  }

  segments.reverse();
  return formatJsonPath(segments);
}

function getLineNumberFromOffset(text: string, offset: number): number {
  let line = 1;
  const limit = Math.min(offset, text.length);
  for (let i = 0; i < limit; i++) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
    }
  }
  return line;
}

/**
 * Finds the 1-based line number matching a JSONPath expression in raw JSON text.
 */
export function findLineForJsonPath(
  rawContent: string,
  path: string,
): number | null {
  const segments = parseJsonPath(path);
  if (!segments) return null;
  if (segments.length === 0) return 1;

  const tree = jsonLanguage.parser.parse(rawContent);
  type LezerNode = ReturnType<typeof tree.resolveInner>;
  let node: LezerNode | null = tree.topNode.firstChild;
  if (!node) return null;

  for (const segment of segments) {
    if (!node) return null;
    if (typeof segment === "string") {
      if (node.name !== "Object") return null;
      let prop: LezerNode | null = node.getChild("Property");
      let matched: LezerNode | null = null;
      while (prop) {
        const nameNode = prop.getChild("PropertyName");
        if (nameNode) {
          const key = unquoteJsonString(
            rawContent.slice(nameNode.from, nameNode.to),
          );
          if (key === segment) {
            matched = prop;
            break;
          }
        }
        let cursor: LezerNode | null = prop.nextSibling;
        while (cursor && cursor.name !== "Property") {
          cursor = cursor.nextSibling;
        }
        prop = cursor;
      }
      if (!matched) return null;
      // Last segment jumps straight to the property declaration line
      if (segment === segments[segments.length - 1]) {
        return getLineNumberFromOffset(rawContent, matched.from);
      }
      // Step into property value node
      let valueNode: LezerNode | null = matched.firstChild;
      while (
        valueNode &&
        (valueNode.name === "PropertyName" || valueNode.name === ":")
      ) {
        valueNode = valueNode.nextSibling;
      }
      if (!valueNode) return getLineNumberFromOffset(rawContent, matched.from);
      node = valueNode;
    } else {
      if (node.name !== "Array") return null;
      let idx = 0;
      let child: LezerNode | null = node.firstChild;
      let found: LezerNode | null = null;
      while (child) {
        if (child.name !== "[" && child.name !== "]" && child.name !== ",") {
          if (idx === segment) {
            found = child;
            break;
          }
          idx += 1;
        }
        child = child.nextSibling;
      }
      if (!found) return null;
      node = found;
    }
  }

  return node ? getLineNumberFromOffset(rawContent, node.from) : null;
}
