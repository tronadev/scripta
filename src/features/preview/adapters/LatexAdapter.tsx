import React, { useCallback, useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import type { PreviewAdapterProps } from "./types";
import {
  compileLatexDocument,
  type LatexRenderResult,
} from "../services/latexCompilerService";
import { exportLatexAsHtml } from "../services/latexExportService";
import { printLiveElement } from "../../../core/utils/printUtils";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { useDocumentScrollSync } from "../hooks/useDocumentScrollSync";
import { LatexPreviewActions } from "../components/LatexPreviewActions";
import { EmptyState } from "../../../shared/components/EmptyState";
import { InlineBanner } from "../../../shared/components/InlineBanner";
import "../styles/latexPreview.css";

const EMPTY_RESULT: LatexRenderResult = {
  html: "",
  title: "",
  titleHtml: "",
  author: "",
  authorHtml: "",
  date: "",
  headings: [],
  hasErrors: false,
  errors: [],
  diagnostics: [],
};

const COMPILE_DEBOUNCE_MS = 100;

export const LatexAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const rawContent = tab.content || "";
  const isFirstCompileRef = useRef(true);

  const session = usePreviewSessionStore((s) => s.sessions[tab.id]);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);

  const numberSections = session?.latexNumberSections ?? true;
  const numberEquations = session?.latexNumberEquations ?? true;
  const paperLayout = session?.latexPaperLayout ?? "paper";
  const fontFamily = session?.latexFontFamily ?? "serif";
  const syncMode = session?.latexScrollSync ?? "bidirectional";

  const [renderResult, setRenderResult] = useState<LatexRenderResult>(EMPTY_RESULT);

  // Debounced async compilation via lazy-loaded KaTeX (keeps previous HTML visible to avoid flicker)
  useEffect(() => {
    if (!rawContent.trim()) {
      return;
    }

    let isCancelled = false;
    const delay = isFirstCompileRef.current ? 0 : COMPILE_DEBOUNCE_MS;
    isFirstCompileRef.current = false;

    const timer = window.setTimeout(() => {
      void compileLatexDocument(rawContent, {
        numberSections,
        numberEquations,
      })
        .then((result) => {
          if (!isCancelled) {
            setRenderResult(result);
          }
        })
        .catch((err: unknown) => {
          if (!isCancelled) {
            const message = err instanceof Error ? err.message : String(err);
            setRenderResult((prev) => ({
              ...prev,
              hasErrors: true,
              errors: [message],
              diagnostics: [{ message, line: 1 }],
            }));
          }
        });
    }, delay);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [rawContent, numberSections, numberEquations]);

  const isEmpty = !rawContent.trim();
  const activeResult = isEmpty ? EMPTY_RESULT : renderResult;

  // Print the academic <article> element directly so outer flex centering never breaks pagination.
  useEffect(() => {
    if (!setPrintHandler) return;
    if (isEmpty) {
      setPrintHandler(null);
      return;
    }
    setPrintHandler(() => {
      if (contentRef.current) {
        printLiveElement(contentRef.current, { title: tab.name });
      }
    });
    return () => setPrintHandler(null);
  }, [setPrintHandler, isEmpty, tab.name]);

  const {
    handlePreviewDoubleClick,
    scrollToHeading,
    scrollToAnchor,
    getBridge,
  } = useDocumentScrollSync({
    scrollContainerRef,
    contentRef,
    syncMode,
    clickToJump: true,
    renderVersion: activeResult.html,
    ignoreDoubleClickSelector: "a, button, input, .latex-ref, .latex-link",
  });

  const handleJumpToLine = useCallback(
    (line: number) => {
      getBridge()?.goToLine(line, 1);
    },
    [getBridge],
  );

  const handleToggleSync = useCallback(() => {
    updateSession(tab.id, {
      latexScrollSync: syncMode === "off" ? "bidirectional" : "off",
    });
  }, [tab.id, syncMode, updateSession]);

  const handleToggleNumberSections = useCallback(() => {
    updateSession(tab.id, { latexNumberSections: !numberSections });
  }, [tab.id, numberSections, updateSession]);

  const handleToggleNumberEquations = useCallback(() => {
    updateSession(tab.id, { latexNumberEquations: !numberEquations });
  }, [tab.id, numberEquations, updateSession]);

  const handleChangePaperLayout = useCallback(
    (layout: "paper" | "full") => {
      updateSession(tab.id, { latexPaperLayout: layout });
    },
    [tab.id, updateSession],
  );

  const handleChangeFontFamily = useCallback(
    (font: "serif" | "sans") => {
      updateSession(tab.id, { latexFontFamily: font });
    },
    [tab.id, updateSession],
  );

  const handleExportHtml = useCallback(() => {
    exportLatexAsHtml(activeResult, tab.name, fontFamily);
  }, [activeResult, tab.name, fontFamily]);

  // Register Preview header actions
  useEffect(() => {
    if (!setHeaderActions) return;
    setHeaderActions(
      <LatexPreviewActions
        headings={activeResult.headings}
        syncMode={syncMode}
        numberSections={numberSections}
        numberEquations={numberEquations}
        paperLayout={paperLayout}
        fontFamily={fontFamily}
        onSelectHeading={scrollToHeading}
        onToggleSync={handleToggleSync}
        onExportHtml={handleExportHtml}
        onToggleNumberSections={handleToggleNumberSections}
        onToggleNumberEquations={handleToggleNumberEquations}
        onChangePaperLayout={handleChangePaperLayout}
        onChangeFontFamily={handleChangeFontFamily}
      />,
    );
    return () => setHeaderActions(null);
  }, [
    setHeaderActions,
    activeResult.headings,
    syncMode,
    numberSections,
    numberEquations,
    paperLayout,
    fontFamily,
    scrollToHeading,
    handleToggleSync,
    handleExportHtml,
    handleToggleNumberSections,
    handleToggleNumberEquations,
    handleChangePaperLayout,
    handleChangeFontFamily,
  ]);

  // Intercept internal `#anchor` links (\ref, \eqref, \footnote, \tableofcontents)
  const handleContainerClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!href.startsWith("#") || href.length <= 1) return;
      e.preventDefault();
      scrollToAnchor(decodeURIComponent(href.slice(1)));
    },
    [scrollToAnchor],
  );

  if (isEmpty) {
    return (
      <EmptyState
        icon={<FileText className="w-10 h-10 stroke-[1.25]" />}
        title="Empty LaTeX Document"
        description="Start typing LaTeX code with sections, text, equations ($...$), or tables to see the live document preview."
      />
    );
  }

  const firstDiagnostic = activeResult.diagnostics[0];

  return (
    <div
      ref={scrollContainerRef}
      onDoubleClick={handlePreviewDoubleClick}
      className="h-full w-full overflow-auto p-4 sm:p-8 bg-[var(--bg-preview)] flex justify-center items-start select-text"
    >
      {/* Paper-like academic container */}
      <article
        ref={contentRef}
        data-font={fontFamily}
        className={`latex-paper-article w-full ${
          paperLayout === "paper" ? "max-w-3xl" : "max-w-none"
        } bg-[var(--bg-app)] border border-[var(--border-color)] rounded-xl shadow-xs p-6 sm:p-10 transition-colors`}
      >
        {/* Document Header (Title, Author, Date) */}
        {(activeResult.titleHtml ||
          activeResult.authorHtml ||
          activeResult.date) && (
          <header
            data-source-line="1"
            className="mb-8 pb-6 border-b border-[var(--border-color)] text-center"
          >
            {activeResult.titleHtml && (
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-highlight)] mb-2"
                dangerouslySetInnerHTML={{ __html: activeResult.titleHtml }}
              />
            )}
            {activeResult.authorHtml && (
              <div
                className="text-sm font-medium text-[var(--text-main)] mb-1"
                dangerouslySetInnerHTML={{ __html: activeResult.authorHtml }}
              />
            )}
            {activeResult.date && (
              <div className="text-xs text-[var(--text-muted)]">
                {activeResult.date}
              </div>
            )}
          </header>
        )}

        {/* Real KaTeX diagnostics banner with Jump to line */}
        {firstDiagnostic && (
          <div data-no-print="true" className="mb-4">
            <InlineBanner
              variant="error"
              compact
              dismissible={false}
              message={
                activeResult.diagnostics.length > 1
                  ? `${firstDiagnostic.message} (+${activeResult.diagnostics.length - 1} more)`
                  : firstDiagnostic.message
              }
              action={
                firstDiagnostic.line > 0 ? (
                  <button
                    type="button"
                    onClick={() => handleJumpToLine(firstDiagnostic.line)}
                    className="px-2 py-0.5 rounded border border-current/30 hover:bg-black/10 text-[0.6875rem] font-medium whitespace-nowrap cursor-pointer"
                  >
                    Jump to line {firstDiagnostic.line}
                  </button>
                ) : undefined
              }
            />
          </div>
        )}

        {/* LaTeX Compiled Content */}
        <div
          onClick={handleContainerClick}
          className="latex-preview-content max-w-none"
          dangerouslySetInnerHTML={{ __html: activeResult.html }}
        />
      </article>
    </div>
  );
};
