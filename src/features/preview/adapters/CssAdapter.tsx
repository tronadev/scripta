import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import type { PreviewAdapterProps } from "./types";
import { Code2, ExternalLink, FilePlus2, Link2 } from "lucide-react";
import { useEditorStore } from "../../tabs/store";
import { useSettingsStore } from "../../settings/store/settingsStore";
import { useSystemPrefersDark } from "../hooks/useSystemPrefersDark";
import { useGroupedSiblingTabs } from "../hooks/useGroupedSiblingTabs";
import { usePreviewSessionStore } from "../store/previewSessionStore";
import { CssPreviewActions } from "../components/CssPreviewActions";
import {
  DEFAULT_CSS_TEMPLATE_ID,
  buildDetachedHtmlDocument,
  getCssTemplateById,
} from "../services/cssPreviewTemplates";
import {
  compileCssPreviewDoc,
  findTargetHtmlInGroup,
  type CssCanvasTheme,
} from "../services/tabGroupAssetResolver";

const DEFAULT_HTML_PANE_RATIO = 0.4;
const PREVIEW_DEBOUNCE_MS = 150;

export const CssAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const session = usePreviewSessionStore((s) => s.sessions[tab.id]);
  const updateSession = usePreviewSessionStore((s) => s.updateSession);

  const selectedTemplateId = session?.cssTemplateId ?? DEFAULT_CSS_TEMPLATE_ID;
  const customHtml =
    session?.cssCustomHtml ?? getCssTemplateById(selectedTemplateId).html;
  const showHtmlEditor = session?.cssShowHtmlEditor ?? true;
  const htmlPaneHeightRatio = session?.cssHtmlPaneRatio ?? DEFAULT_HTML_PANE_RATIO;
  const canvasTheme: CssCanvasTheme = session?.cssCanvasTheme ?? "auto";
  const preferredHtmlTabId = session?.cssTargetHtmlTabId;

  const siblingHtmlTabs = useGroupedSiblingTabs(tab.id, tab.groupId, "html");
  const siblingCssTabs = useGroupedSiblingTabs(tab.id, tab.groupId, "css");

  const themeSetting = useSettingsStore((s) => s.settings.theme);
  const systemPrefersDark = useSystemPrefersDark();
  const resolvedAppTheme: "dark" | "light" =
    themeSetting === "system"
      ? systemPrefersDark
        ? "dark"
        : "light"
      : themeSetting;

  const targetHtmlResolution = useMemo(
    () =>
      findTargetHtmlInGroup(
        { id: tab.id, name: tab.name },
        siblingHtmlTabs,
        preferredHtmlTabId,
      ),
    [tab.id, tab.name, siblingHtmlTabs, preferredHtmlTabId],
  );

  const activeHtmlContent = targetHtmlResolution
    ? targetHtmlResolution.tab.content
    : customHtml;

  const nextCompiledDoc = useMemo(
    () =>
      compileCssPreviewDoc({
        cssContent: tab.content || "",
        cssTabName: tab.name,
        htmlContent: activeHtmlContent,
        siblingCssTabs,
        canvasTheme,
        resolvedAppTheme,
      }),
    [
      tab.content,
      tab.name,
      activeHtmlContent,
      siblingCssTabs,
      canvasTheme,
      resolvedAppTheme,
    ],
  );

  // Debounce iframe srcDoc updates while typing; render immediately on mount.
  const [debouncedDoc, setDebouncedDoc] = useState(nextCompiledDoc);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedDoc(nextCompiledDoc);
    }, PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [nextCompiledDoc]);

  const handleSelectTemplate = useCallback(
    (templateId: string) => {
      const preset = getCssTemplateById(templateId);
      updateSession(tab.id, {
        cssTemplateId: preset.id,
        cssCustomHtml: preset.html,
      });
    },
    [tab.id, updateSession],
  );

  const handleToggleHtmlEditor = useCallback(() => {
    updateSession(tab.id, { cssShowHtmlEditor: !showHtmlEditor });
  }, [tab.id, showHtmlEditor, updateSession]);

  const handleSelectCanvasTheme = useCallback(
    (theme: CssCanvasTheme) => {
      updateSession(tab.id, { cssCanvasTheme: theme });
    },
    [tab.id, updateSession],
  );

  const handleSelectTargetHtml = useCallback(
    (htmlTabId: string) => {
      updateSession(tab.id, { cssTargetHtmlTabId: htmlTabId });
    },
    [tab.id, updateSession],
  );

  const handleOpenTargetHtml = useCallback((htmlTabId: string) => {
    useEditorStore.getState().setActiveTab(htmlTabId);
  }, []);

  const handleDetachHtmlToGroup = useCallback(() => {
    const store = useEditorStore.getState();
    const htmlContent = buildDetachedHtmlDocument(customHtml, tab.name);
    let groupId = tab.groupId;
    if (!groupId) {
      const groupName = tab.name.replace(/\.[^.]+$/, "") || "CSS Preview";
      groupId = store.createTabGroup(groupName, "emerald", tab.id);
    }
    const newHtmlId = store.createTabInGroup(groupId, {
      name: "target.html",
      content: htmlContent,
      language: "html",
      activate: true,
    });
    updateSession(tab.id, { cssTargetHtmlTabId: newHtmlId });
  }, [customHtml, tab.id, tab.name, tab.groupId, updateSession]);

  // Inject trailing actions into unified PreviewPanel header
  useEffect(() => {
    setHeaderActions?.(
      <CssPreviewActions
        groupedTargetHtml={targetHtmlResolution?.tab ?? null}
        siblingHtmlTabs={siblingHtmlTabs}
        selectedTemplateId={selectedTemplateId}
        showHtmlEditor={showHtmlEditor}
        canvasTheme={canvasTheme}
        onSelectTargetHtml={handleSelectTargetHtml}
        onOpenTargetHtml={handleOpenTargetHtml}
        onSelectTemplate={handleSelectTemplate}
        onToggleHtmlEditor={handleToggleHtmlEditor}
        onDetachHtmlToGroup={handleDetachHtmlToGroup}
        onSelectCanvasTheme={handleSelectCanvasTheme}
      />,
    );
    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    targetHtmlResolution,
    siblingHtmlTabs,
    selectedTemplateId,
    showHtmlEditor,
    canvasTheme,
    handleSelectTargetHtml,
    handleOpenTargetHtml,
    handleSelectTemplate,
    handleToggleHtmlEditor,
    handleDetachHtmlToGroup,
    handleSelectCanvasTheme,
  ]);

  // Register iframe print handler so printing captures the rendered output only.
  const iframeRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    setPrintHandler?.(() => {
      iframeRef.current?.contentWindow?.print();
    });
    return () => setPrintHandler?.(null);
  }, [setPrintHandler]);

  // Interactive divider drag with guaranteed unmount cleanup.
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (isDraggingRef.current) {
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };
  }, []);

  const handleDividerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    setIsDragging(true);
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
  };

  const handleDividerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;
    const clamped = Math.max(0.15, Math.min(0.8, (e.clientY - rect.top) / rect.height));
    updateSession(tab.id, { cssHtmlPaneRatio: clamped });
  };

  const handleDividerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer capture may already be released
    }
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  };

  const isGrouped = Boolean(targetHtmlResolution);

  return (
    <div
      ref={containerRef}
      id="css-adapter-container"
      className="h-full w-full flex flex-col overflow-hidden bg-[var(--bg-preview)] relative"
    >
      {/* Linked Group Banner (replaces inline textarea when an HTML tab shares the group) */}
      {isGrouped && targetHtmlResolution && (
        <div className="h-7 px-3 bg-[var(--bg-toolbar)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[0.6875rem] text-[var(--text-muted)] shrink-0 select-none">
          <div className="flex items-center gap-1.5 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span className="truncate">
              Linked with{" "}
              <strong className="text-[var(--text-main)] font-mono font-semibold">
                {targetHtmlResolution.tab.name}
              </strong>
            </span>
            <span className="text-[0.625rem] px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-subtle)] shrink-0">
              {targetHtmlResolution.linkedViaTag
                ? "via <link>"
                : "auto-injected"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleOpenTargetHtml(targetHtmlResolution.tab.id)}
            className="flex items-center gap-1 text-[0.625rem] font-medium text-[var(--accent-blue)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer shrink-0"
            title={`Open ${targetHtmlResolution.tab.name}`}
          >
            <ExternalLink className="w-3 h-3" />
            <span>Open</span>
          </button>
        </div>
      )}

      {/* Standalone Template HTML Source Editor */}
      {!isGrouped && showHtmlEditor && (
        <div
          style={{ height: `${htmlPaneHeightRatio * 100}%` }}
          className="w-full flex flex-col bg-[var(--bg-surface)] border-b border-[var(--border-color)] overflow-hidden shrink-0"
        >
          <div className="h-7 px-3 bg-[var(--bg-toolbar)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[0.6875rem] text-[var(--text-muted)] select-none">
            <div className="flex items-center gap-1.5 font-mono min-w-0">
              <Code2 className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
              <span className="text-[var(--text-main)] font-semibold truncate">
                Target HTML Template
              </span>
            </div>
            <button
              type="button"
              onClick={handleDetachHtmlToGroup}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-medium text-[var(--text-main)] bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer shrink-0"
              title="Move template into a target.html tab grouped with this CSS file"
            >
              <FilePlus2 className="w-3 h-3 text-[var(--accent-blue)]" />
              <span>Detach to Group</span>
            </button>
          </div>
          <textarea
            value={customHtml}
            onChange={(e) =>
              updateSession(tab.id, {
                cssCustomHtml: e.target.value,
                cssTemplateId: "custom",
              })
            }
            placeholder="Enter custom HTML code to preview with your CSS..."
            className="flex-1 w-full p-3 font-mono text-xs bg-transparent text-[var(--text-main)] resize-none outline-none leading-relaxed select-text"
            spellCheck={false}
          />
        </div>
      )}

      {/* Interactive Drag Divider */}
      {!isGrouped && showHtmlEditor && (
        <div
          onPointerDown={handleDividerPointerDown}
          onPointerMove={handleDividerPointerMove}
          onPointerUp={handleDividerPointerUp}
          onPointerCancel={handleDividerPointerUp}
          onDoubleClick={() =>
            updateSession(tab.id, { cssHtmlPaneRatio: DEFAULT_HTML_PANE_RATIO })
          }
          className={`h-2.5 w-full shrink-0 relative flex items-center justify-center cursor-row-resize select-none touch-none transition-colors border-y border-[var(--border-subtle)] z-20 group ${
            isDragging
              ? "bg-[var(--accent)]/30"
              : "bg-[var(--border-subtle)] hover:bg-[var(--accent-blue)]/50 active:bg-[var(--accent)]/50"
          }`}
          title="Drag to resize HTML pane (Double click to reset)"
        >
          <div
            className={`w-10 h-1 rounded-full transition-colors ${
              isDragging
                ? "bg-[var(--accent)]"
                : "bg-[var(--text-subtle)] group-hover:bg-white group-active:bg-white"
            }`}
          />
        </div>
      )}

      {/* Live Styled Sandboxed Output */}
      <div className="flex-1 w-full h-full relative overflow-hidden bg-[var(--bg-preview)]">
        {isDragging && (
          <div className="absolute inset-0 z-30 cursor-row-resize" />
        )}
        <iframe
          ref={iframeRef}
          srcDoc={debouncedDoc}
          title="CSS Preview Sandbox"
          sandbox="allow-scripts allow-modals"
          className="w-full h-full border-none"
          style={{ pointerEvents: isDragging ? "none" : "auto" }}
        />
      </div>
    </div>
  );
};
