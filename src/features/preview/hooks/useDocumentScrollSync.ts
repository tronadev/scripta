import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { MarkdownScrollSyncMode } from "../../../core/types/file.types";
import { useOptionalEditorView } from "../../editor/context/useEditorView";
import type { IEditorBridge } from "../../editor/bridge/types";

export type DocumentScrollSyncMode = MarkdownScrollSyncMode;

export interface DocumentHeadingItem {
  id: string;
  text: string;
  level: number;
  line: number;
  /** Optional hierarchical number prefix (e.g. "1", "1.1") for academic documents. */
  number?: string;
}

export interface SourceLineAnchor {
  line: number;
  top: number;
}

const SYNC_LOCK_RELEASE_MS = 140;

const DEFAULT_IGNORE_DBLCLICK_SELECTOR =
  "a, button, input, [data-mermaid-toolbar='true'], .md-code-header";

/**
 * Collects sorted `[data-source-line]` anchor offsets relative to `scrollContainer`.
 */
export function collectSourceLineAnchors(
  scrollContainer: HTMLElement,
  contentRoot: HTMLElement,
): SourceLineAnchor[] {
  const containerRect = scrollContainer.getBoundingClientRect();
  const baseScrollTop = scrollContainer.scrollTop;
  const elements = contentRoot.querySelectorAll<HTMLElement>("[data-source-line]");
  const byLine = new Map<number, number>();

  for (const el of elements) {
    const raw = el.getAttribute("data-source-line");
    const line = raw ? Number.parseInt(raw, 10) : NaN;
    if (!Number.isFinite(line) || line < 1) continue;
    const top = Math.max(
      0,
      el.getBoundingClientRect().top - containerRect.top + baseScrollTop,
    );
    const existing = byLine.get(line);
    if (existing === undefined || top < existing) {
      byLine.set(line, top);
    }
  }

  return Array.from(byLine.entries())
    .map(([line, top]) => ({ line, top }))
    .sort((a, b) => a.line - b.line);
}

/**
 * Linearly interpolates a scrollTop offset for a given fractional source line.
 */
export function interpolateScrollTopForLine(
  anchors: readonly SourceLineAnchor[],
  targetLine: number,
  maxScrollTop: number,
): number {
  if (anchors.length === 0) return 0;
  if (targetLine <= 1) return 0;
  if (targetLine <= anchors[0].line) {
    const span = anchors[0].line - 1;
    const ratio = span > 0 ? (targetLine - 1) / span : 0;
    return Math.max(0, Math.min(maxScrollTop, ratio * anchors[0].top));
  }

  const last = anchors[anchors.length - 1];
  if (targetLine >= last.line) return maxScrollTop;

  for (let i = 0; i < anchors.length - 1; i++) {
    const cur = anchors[i];
    const next = anchors[i + 1];
    if (targetLine >= cur.line && targetLine <= next.line) {
      const span = next.line - cur.line;
      const ratio = span > 0 ? (targetLine - cur.line) / span : 0;
      return Math.max(
        0,
        Math.min(maxScrollTop, cur.top + ratio * (next.top - cur.top)),
      );
    }
  }

  return maxScrollTop;
}

function rawInterpolateLineForScrollTop(
  anchors: readonly SourceLineAnchor[],
  scrollTop: number,
): number {
  if (anchors.length === 0) return 1;
  if (scrollTop <= 0) return 1;
  if (scrollTop < anchors[0].top) {
    if (anchors[0].line <= 1 || anchors[0].top <= 0) return anchors[0].line;
    const ratio = scrollTop / anchors[0].top;
    return 1 + ratio * (anchors[0].line - 1);
  }

  const last = anchors[anchors.length - 1];
  if (scrollTop >= last.top) return last.line;

  for (let i = 0; i < anchors.length - 1; i++) {
    const cur = anchors[i];
    const next = anchors[i + 1];
    if (scrollTop >= cur.top && scrollTop <= next.top) {
      const span = next.top - cur.top;
      const ratio = span > 0 ? (scrollTop - cur.top) / span : 0;
      return cur.line + ratio * (next.line - cur.line);
    }
  }

  return last.line;
}

/**
 * Linearly interpolates a fractional 1-based source line for a given scrollTop offset.
 * When `maxScrollTop` is supplied, smoothly blends the bottom tail so reaching the
 * end of the preview container also scrolls the editor cleanly to the end of the file.
 */
export function interpolateLineForScrollTop(
  anchors: readonly SourceLineAnchor[],
  scrollTop: number,
  maxScrollTop?: number,
): number {
  if (anchors.length === 0) return 1;
  const baseLine = rawInterpolateLineForScrollTop(anchors, scrollTop);

  if (maxScrollTop === undefined || maxScrollTop <= 0) {
    return baseLine;
  }

  const last = anchors[anchors.length - 1];
  if (scrollTop >= maxScrollTop - 1) {
    return last.line;
  }

  const lineAtMax = rawInterpolateLineForScrollTop(anchors, maxScrollTop);
  if (lineAtMax < last.line) {
    const blendSpan = Math.min(200, maxScrollTop * 0.25);
    const blendStart = maxScrollTop - blendSpan;
    if (blendSpan > 0 && scrollTop > blendStart) {
      const t = Math.min(1, (scrollTop - blendStart) / blendSpan);
      return baseLine + t * (last.line - lineAtMax);
    }
  }

  return baseLine;
}

export function flashDocumentElement(el: HTMLElement): void {
  el.classList.remove("md-sync-highlight");
  // Force reflow so rapid jumps re-trigger the animation
  void el.offsetWidth;
  el.classList.add("md-sync-highlight");
}

export interface UseDocumentScrollSyncOptions {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLElement | null>;
  syncMode: DocumentScrollSyncMode;
  clickToJump: boolean;
  /** Version token that changes whenever rendered HTML/blocks update. */
  renderVersion: string;
  /** Selector for interactive descendants that ignore double-click jump. */
  ignoreDoubleClickSelector?: string;
}

export interface DocumentScrollSyncHandlers {
  handlePreviewDoubleClick: (e: React.MouseEvent<HTMLElement>) => void;
  scrollToHeading: (id: string, line: number) => void;
  scrollToAnchor: (id: string) => void;
  getBridge: () => IEditorBridge | null;
}

/**
 * Coordinates bidirectional position binding between the active CodeMirror
 * editor pane (via `IEditorBridge`) and any `[data-source-line]` document
 * preview (Markdown, LaTeX, etc.) with linear interpolation and loop guards.
 */
export function useDocumentScrollSync({
  scrollContainerRef,
  contentRef,
  syncMode,
  clickToJump,
  renderVersion,
  ignoreDoubleClickSelector = DEFAULT_IGNORE_DBLCLICK_SELECTOR,
}: UseDocumentScrollSyncOptions): DocumentScrollSyncHandlers {
  const editorViewCtx = useOptionalEditorView();
  const lockSourceRef = useRef<"editor" | "preview" | null>(null);
  const lockTimerRef = useRef<number | null>(null);

  const acquireLock = useCallback((source: "editor" | "preview") => {
    lockSourceRef.current = source;
    if (lockTimerRef.current !== null) {
      window.clearTimeout(lockTimerRef.current);
    }
    lockTimerRef.current = window.setTimeout(() => {
      lockSourceRef.current = null;
      lockTimerRef.current = null;
    }, SYNC_LOCK_RELEASE_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
      }
    };
  }, []);

  const getBridge = useCallback((): IEditorBridge | null => {
    return editorViewCtx?.getActiveBridge() ?? null;
  }, [editorViewCtx]);

  // Editor -> Preview scroll sync
  useEffect(() => {
    if (syncMode === "off" || !editorViewCtx) return;

    let unsubscribeScroll: (() => void) | null = null;

    const attach = () => {
      if (unsubscribeScroll) {
        unsubscribeScroll();
        unsubscribeScroll = null;
      }
      const bridge = editorViewCtx.getActiveBridge();
      if (!bridge) return;

      unsubscribeScroll = bridge.onScroll((topLine) => {
        if (lockSourceRef.current === "preview") return;
        const scrollEl = scrollContainerRef.current;
        const rootEl = contentRef.current;
        if (!scrollEl || !rootEl) return;

        const maxScrollTop = Math.max(
          0,
          scrollEl.scrollHeight - scrollEl.clientHeight,
        );
        if (maxScrollTop <= 0) return;

        const anchors = collectSourceLineAnchors(scrollEl, rootEl);
        if (anchors.length === 0) return;

        const nextTop = interpolateScrollTopForLine(
          anchors,
          topLine,
          maxScrollTop,
        );
        if (Math.abs(scrollEl.scrollTop - nextTop) < 1) return;

        acquireLock("editor");
        scrollEl.scrollTop = nextTop;
      });
    };

    attach();
    const unsubscribePane = editorViewCtx.subscribePaneChange(attach);

    return () => {
      unsubscribePane();
      if (unsubscribeScroll) unsubscribeScroll();
    };
  }, [
    editorViewCtx,
    syncMode,
    scrollContainerRef,
    contentRef,
    renderVersion,
    acquireLock,
  ]);

  // Preview -> Editor scroll sync
  useEffect(() => {
    if (syncMode !== "bidirectional" || !editorViewCtx) return;
    const scrollEl = scrollContainerRef.current;
    if (!scrollEl) return;

    let rafId: number | null = null;

    const handleScroll = () => {
      if (lockSourceRef.current === "editor") return;
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (lockSourceRef.current === "editor") return;
        const rootEl = contentRef.current;
        const bridge = editorViewCtx.getActiveBridge();
        if (!rootEl || !bridge) return;

        const anchors = collectSourceLineAnchors(scrollEl, rootEl);
        if (anchors.length === 0) return;

        const maxScrollTop = Math.max(
          0,
          scrollEl.scrollHeight - scrollEl.clientHeight,
        );
        const targetLine = interpolateLineForScrollTop(
          anchors,
          scrollEl.scrollTop,
          maxScrollTop,
        );
        acquireLock("preview");
        bridge.scrollToLine(targetLine);
      });
    };

    scrollEl.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      scrollEl.removeEventListener("scroll", handleScroll);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
  }, [
    editorViewCtx,
    syncMode,
    scrollContainerRef,
    contentRef,
    renderVersion,
    acquireLock,
  ]);

  const handlePreviewDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!clickToJump) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(ignoreDoubleClickSelector)) {
        return;
      }

      const anchorEl = target.closest<HTMLElement>("[data-source-line]");
      if (!anchorEl) return;

      const line = Number.parseInt(
        anchorEl.getAttribute("data-source-line") || "",
        10,
      );
      if (!Number.isFinite(line) || line < 1) return;

      const bridge = getBridge();
      if (!bridge) return;

      acquireLock("preview");
      bridge.goToLine(line, 1);
    },
    [clickToJump, ignoreDoubleClickSelector, getBridge, acquireLock],
  );

  const scrollToAnchor = useCallback(
    (id: string) => {
      const rootEl = contentRef.current;
      if (!rootEl || !id) return;
      const safeId =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(id)
          : id;
      const targetEl = rootEl.querySelector<HTMLElement>(`#${safeId}`);
      if (targetEl) {
        acquireLock("editor");
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        flashDocumentElement(targetEl);
      }
    },
    [contentRef, acquireLock],
  );

  const scrollToHeading = useCallback(
    (id: string, line: number) => {
      scrollToAnchor(id);
      if (syncMode !== "off") {
        const bridge = getBridge();
        if (bridge) {
          acquireLock("preview");
          bridge.scrollToLine(line);
        }
      }
    },
    [scrollToAnchor, syncMode, getBridge, acquireLock],
  );

  return {
    handlePreviewDoubleClick,
    scrollToHeading,
    scrollToAnchor,
    getBridge,
  };
}
