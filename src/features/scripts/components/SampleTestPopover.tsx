import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, FlaskConical } from "lucide-react";
import type { ScriptSampleTest } from "../types/script.types";
import { Z_INDEX } from "../../../core/constants/zIndex";

export interface SampleTestPopoverProps {
  sampleTest: ScriptSampleTest;
  scriptName?: string;
  size?: "sm" | "md";
}

export const SampleTestPopover: React.FC<SampleTestPopoverProps> = ({
  sampleTest,
  scriptName,
  size = "sm",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<"input" | "output" | null>(
    null,
  );
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);
  const openedByHoverRef = useRef(false);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openPopover = (viaHover = false) => {
    clearCloseTimer();
    if (!isOpen && viaHover) {
      openedByHoverRef.current = true;
    }
    setIsOpen(true);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      openedByHoverRef.current = false;
      setIsOpen(false);
    }, 150);
  };

  useEffect(() => {
    return () => clearCloseTimer();
  }, []);

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popoverWidth = 320;
    const gutter = 8;

    let left = rect.right - popoverWidth;
    if (left < gutter) left = gutter;
    if (left + popoverWidth > window.innerWidth - gutter) {
      left = Math.max(gutter, window.innerWidth - popoverWidth - gutter);
    }

    const estimatedHeight = 260;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight || rect.top < estimatedHeight
        ? rect.bottom + 6
        : Math.max(gutter, rect.top - estimatedHeight - 6);

    setCoords({ top, left });
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen]);

  const handleCopy = async (field: "input" | "output", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1400);
    } catch {
      // Ignore clipboard failures
    }
  };

  const paramEntries = sampleTest.inputs
    ? Object.entries(sampleTest.inputs)
    : [];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={() => openPopover(true)}
        onMouseLeave={scheduleClose}
        onClick={(e) => {
          e.stopPropagation();
          clearCloseTimer();
          if (openedByHoverRef.current) {
            openedByHoverRef.current = false;
            setIsOpen(true);
          } else {
            setIsOpen((prev) => !prev);
          }
        }}
        title="View sample input & output"
        aria-label={
          scriptName
            ? `View sample test for ${scriptName}`
            : "View sample test"
        }
        aria-expanded={isOpen}
        className={`inline-flex items-center justify-center rounded-sm border transition-colors cursor-pointer shrink-0 ${
          size === "sm" ? "p-1" : "p-1.5"
        } ${
          isOpen
            ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)]"
            : "bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent)]"
        }`}
      >
        <FlaskConical className="w-3.5 h-3.5" />
      </button>

      {isOpen &&
        coords &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={
              scriptName ? `Sample test for ${scriptName}` : "Sample test"
            }
            onMouseEnter={() => openPopover(false)}
            onMouseLeave={scheduleClose}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: "20rem",
              maxWidth: "calc(100vw - 1rem)",
              zIndex: Z_INDEX.DROPDOWN_PORTAL,
            }}
            className="flex flex-col gap-2 p-2.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-xl text-[var(--text-main)]"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-1.5 text-[0.6875rem] font-semibold text-[var(--text-highlight)] min-w-0">
                <FlaskConical className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span className="truncate">Sample Test</span>
              </div>
              {scriptName && (
                <span className="text-[0.625rem] text-[var(--text-subtle)] truncate max-w-[10rem]">
                  {scriptName}
                </span>
              )}
            </div>

            {paramEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {paramEntries.map(([key, val]) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[0.625rem] rounded-sm bg-[var(--bg-editor)] border border-[var(--border-subtle)] font-mono text-[var(--text-muted)] max-w-full truncate"
                  >
                    <span className="text-[var(--text-subtle)]">{key}:</span>
                    <span className="text-[var(--text-main)] truncate">
                      {typeof val === "string" ? val : JSON.stringify(val)}
                    </span>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Input
                </span>
                {sampleTest.input && (
                  <button
                    type="button"
                    onClick={() => void handleCopy("input", sampleTest.input)}
                    className="inline-flex items-center gap-1 text-[0.625rem] text-[var(--text-subtle)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    {copiedField === "input" ? (
                      <Check className="w-2.5 h-2.5 text-[var(--status-success-text)]" />
                    ) : (
                      <Copy className="w-2.5 h-2.5" />
                    )}
                    <span>{copiedField === "input" ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </div>
              <pre className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] text-[0.6875rem] font-mono max-h-24 overflow-auto whitespace-pre-wrap break-words select-text text-[var(--text-main)]">
                {sampleTest.input || "(none)"}
              </pre>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Output
                </span>
                {sampleTest.output && (
                  <button
                    type="button"
                    onClick={() => void handleCopy("output", sampleTest.output)}
                    className="inline-flex items-center gap-1 text-[0.625rem] text-[var(--text-subtle)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    {copiedField === "output" ? (
                      <Check className="w-2.5 h-2.5 text-[var(--status-success-text)]" />
                    ) : (
                      <Copy className="w-2.5 h-2.5" />
                    )}
                    <span>{copiedField === "output" ? "Copied" : "Copy"}</span>
                  </button>
                )}
              </div>
              <pre className="p-1.5 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-editor)] text-[0.6875rem] font-mono max-h-24 overflow-auto whitespace-pre-wrap break-words select-text text-[var(--text-highlight)]">
                {sampleTest.output || "(empty)"}
              </pre>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
