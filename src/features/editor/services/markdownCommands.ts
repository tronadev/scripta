import { EditorSelection, type StateCommand } from "@codemirror/state";
import { keymap, type KeyBinding } from "@codemirror/view";

const URL_RE = /^(?:https?:\/\/|mailto:)\S+$/i;
const TASK_LINE_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\](\s*.*)$/;
const PLAIN_LIST_LINE_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)(?!\[[ xX]\])(.*)$/;

/**
 * Wraps the current selection(s) with `marker` (e.g. `**`, `*`, `~~`, `` ` ``),
 * or unwraps if already surrounded by `marker`.
 */
export function toggleInlineWrap(marker: string): StateCommand {
  const len = marker.length;
  return ({ state, dispatch }) => {
    const changes = state.changeByRange((range) => {
      const { from, to } = range;
      const selected = state.sliceDoc(from, to);

      // Case 1: Selection itself starts and ends with marker
      if (
        !range.empty &&
        selected.length >= len * 2 &&
        selected.startsWith(marker) &&
        selected.endsWith(marker)
      ) {
        const inner = selected.slice(len, selected.length - len);
        return {
          changes: { from, to, insert: inner },
          range: EditorSelection.range(from, from + inner.length),
        };
      }

      // Case 2: Text outside the selection is wrapped with marker
      const before = state.sliceDoc(Math.max(0, from - len), from);
      const after = state.sliceDoc(to, Math.min(state.doc.length, to + len));
      if (before === marker && after === marker) {
        return {
          changes: [
            { from: from - len, to: from, insert: "" },
            { from: to, to: to + len, insert: "" },
          ],
          range: EditorSelection.range(from - len, to - len),
        };
      }

      // Case 3: Wrap selection (or place cursor between markers when empty)
      const insert = `${marker}${selected}${marker}`;
      return {
        changes: { from, to, insert },
        range: range.empty
          ? EditorSelection.cursor(from + len)
          : EditorSelection.range(from + len, to + len),
      };
    });

    dispatch(state.update(changes, { scrollIntoView: true, userEvent: "input" }));
    return true;
  };
}

/**
 * Inserts a Markdown link around the active selection, choosing sensible
 * cursor placement whether the selection is a URL, label text, or empty.
 */
export const insertMarkdownLink: StateCommand = ({ state, dispatch }) => {
  const changes = state.changeByRange((range) => {
    const selected = state.sliceDoc(range.from, range.to);
    if (range.empty) {
      const insert = "[text](url)";
      return {
        changes: { from: range.from, to: range.to, insert },
        range: EditorSelection.range(range.from + 1, range.from + 5),
      };
    }

    if (URL_RE.test(selected.trim())) {
      const trimmed = selected.trim();
      const insert = `[](${trimmed})`;
      return {
        changes: { from: range.from, to: range.to, insert },
        range: EditorSelection.cursor(range.from + 1),
      };
    }

    const insert = `[${selected}](url)`;
    const urlStart = range.from + selected.length + 3;
    return {
      changes: { from: range.from, to: range.to, insert },
      range: EditorSelection.range(urlStart, urlStart + 3),
    };
  });

  dispatch(state.update(changes, { scrollIntoView: true, userEvent: "input" }));
  return true;
};

/**
 * Toggles a single Markdown line between unchecked `[ ]`, checked `[x]`,
 * and plain list item / paragraph.
 */
export function toggleTaskCheckboxText(lineText: string): string {
  const taskMatch = TASK_LINE_RE.exec(lineText);
  if (taskMatch) {
    const [, prefix, state, rest] = taskMatch;
    const nextState = state === " " ? "x" : " ";
    return `${prefix}[${nextState}]${rest}`;
  }

  const listMatch = PLAIN_LIST_LINE_RE.exec(lineText);
  if (listMatch) {
    const [, prefix, rest] = listMatch;
    return `${prefix}[ ] ${rest}`;
  }

  const leadingWs = /^\s*/.exec(lineText)?.[0] ?? "";
  const content = lineText.slice(leadingWs.length);
  return `${leadingWs}- [ ] ${content}`;
}

/**
 * Toggles task list checkboxes on every line touched by the selection.
 */
export const toggleTaskListCheckbox: StateCommand = ({ state, dispatch }) => {
  const lineNumbers = new Set<number>();
  for (const range of state.selection.ranges) {
    const startLine = state.doc.lineAt(range.from).number;
    const endLine = state.doc.lineAt(range.to).number;
    for (let n = startLine; n <= endLine; n++) {
      lineNumbers.add(n);
    }
  }

  const changes = Array.from(lineNumbers).map((lineNum) => {
    const line = state.doc.line(lineNum);
    return {
      from: line.from,
      to: line.to,
      insert: toggleTaskCheckboxText(line.text),
    };
  });

  if (changes.length === 0) return false;
  dispatch(state.update({ changes, scrollIntoView: true, userEvent: "input" }));
  return true;
};

export const markdownFormattingBindings: readonly KeyBinding[] = [
  { key: "Mod-b", run: toggleInlineWrap("**"), preventDefault: true },
  { key: "Mod-i", run: toggleInlineWrap("*"), preventDefault: true },
  { key: "Mod-Shift-x", run: toggleInlineWrap("~~"), preventDefault: true },
  { key: "Mod-`", run: toggleInlineWrap("`"), preventDefault: true },
  { key: "Mod-k", run: insertMarkdownLink, preventDefault: true },
  { key: "Alt-Enter", run: toggleTaskListCheckbox, preventDefault: true },
];

export const markdownFormattingKeymap = keymap.of(markdownFormattingBindings);
