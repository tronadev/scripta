import React from "react";
import { InlineBanner } from "../../../shared/components/InlineBanner";

interface MermaidErrorBannerProps {
  message: string;
  documentLine?: number | null;
  onJumpToLine?: (line: number) => void;
  className?: string;
}

/**
 * Shared non-destructive Mermaid syntax error banner used by both
 * standalone `.mmd` preview and embedded Markdown `mermaid` blocks.
 */
export const MermaidErrorBanner: React.FC<MermaidErrorBannerProps> = ({
  message,
  documentLine,
  onJumpToLine,
  className = "",
}) => {
  const canJump =
    Boolean(onJumpToLine) &&
    typeof documentLine === "number" &&
    documentLine >= 1;

  return (
    <InlineBanner
      variant="error"
      compact
      dismissible={false}
      message={message}
      className={className}
      action={
        canJump ? (
          <button
            type="button"
            onClick={() => onJumpToLine?.(documentLine)}
            className="px-2 py-0.5 rounded border border-current/40 text-[0.6875rem] font-medium hover:bg-black/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            Jump to line {documentLine}
          </button>
        ) : undefined
      }
    />
  );
};
