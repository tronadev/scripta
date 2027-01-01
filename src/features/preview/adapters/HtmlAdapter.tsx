import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { PreviewAdapterProps } from "./types";
import { RotateCw, ExternalLink, Link2 } from "lucide-react";
import { useGroupedSiblingTabs } from "../hooks/useGroupedSiblingTabs";
import { resolveHtmlWithGroupedCss } from "../services/tabGroupAssetResolver";

const PREVIEW_DEBOUNCE_MS = 150;

export const HtmlAdapter: React.FC<PreviewAdapterProps> = ({
  tab,
  setHeaderActions,
  setPrintHandler,
}) => {
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const siblingCssTabs = useGroupedSiblingTabs(tab.id, tab.groupId, "css");

  const resolved = useMemo(
    () => resolveHtmlWithGroupedCss(tab.content, siblingCssTabs),
    [tab.content, siblingCssTabs],
  );

  // Debounce iframe srcDoc updates while typing; render immediately on mount.
  const [debouncedHtml, setDebouncedHtml] = useState(resolved.html);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedHtml(resolved.html);
    }, PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [resolved.html]);

  const handleOpenInNewWindow = useCallback(() => {
    const blob = new Blob([resolved.html], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, [resolved.html]);

  const linkedCssCount = resolved.linkedCssNames.length;
  const linkedCssTooltip = useMemo(
    () =>
      linkedCssCount > 0
        ? `Linked from TabGroup: ${resolved.linkedCssNames.join(", ")}`
        : "",
    [linkedCssCount, resolved.linkedCssNames],
  );

  // Inject trailing actions into unified PreviewPanel header
  useEffect(() => {
    setHeaderActions?.(
      <div className="flex items-center gap-1 select-none">
        {linkedCssCount > 0 && (
          <span
            title={linkedCssTooltip}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-medium bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success-text)]"
          >
            <Link2 className="w-3 h-3" />
            <span>{linkedCssCount} CSS</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-highlight)] transition-colors rounded hover:bg-[var(--bg-surface-elevated)]"
          title="Reload HTML Preview"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleOpenInNewWindow}
          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-highlight)] transition-colors rounded hover:bg-[var(--bg-surface-elevated)]"
          title="Open in new window"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>,
    );

    return () => setHeaderActions?.(null);
  }, [
    setHeaderActions,
    handleOpenInNewWindow,
    linkedCssCount,
    linkedCssTooltip,
  ]);

  // Override print to use the iframe's own print context (preserves HTML styles correctly)
  useEffect(() => {
    setPrintHandler?.(() => {
      iframeRef.current?.contentWindow?.print();
    });
    return () => setPrintHandler?.(null);
  }, [setPrintHandler]);

  return (
    <div className="h-full w-full bg-white relative overflow-hidden">
      <iframe
        ref={iframeRef}
        key={reloadKey}
        srcDoc={debouncedHtml}
        title={tab.name}
        sandbox="allow-scripts allow-modals"
        className="w-full h-full border-none"
      />
    </div>
  );
};
