import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  formatCodeLanguageLabel,
  tokenizeCode,
} from "../../services/markdownCodeHighlight";

export interface MarkdownCodeBlockProps {
  lang: string;
  code: string;
  sourceLine: number;
}

/**
 * Memoized fenced code block with semantic syntax highlighting tokens and Copy button.
 */
export const MarkdownCodeBlock: React.FC<MarkdownCodeBlockProps> = React.memo(
  ({ lang, code, sourceLine }) => {
    const [copied, setCopied] = useState(false);
    const resetTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
      };
    }, []);

    const tokens = useMemo(() => tokenizeCode(code, lang), [code, lang]);
    const label = formatCodeLanguageLabel(lang);

    const handleCopy = () => {
      if (!navigator.clipboard?.writeText) return;
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
          setCopied(false);
          resetTimerRef.current = null;
        }, 1500);
      });
    };

    return (
      <div className="md-code-block" data-source-line={sourceLine}>
        <div className="md-code-header" data-no-print="true">
          <span>{label}</span>
          <button
            type="button"
            className="md-copy-btn"
            data-copied={copied ? "true" : undefined}
            aria-label="Copy code block"
            onClick={handleCopy}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre>
          <code
            className={lang ? `language-${lang}` : undefined}
            data-highlighted={tokens.some((t) => t.kind !== "plain") ? "true" : undefined}
          >
            {tokens.map((tok, i) =>
              tok.kind === "plain" ? (
                <React.Fragment key={i}>{tok.value}</React.Fragment>
              ) : (
                <span key={i} className={`md-tok-${tok.kind}`}>
                  {tok.value}
                </span>
              ),
            )}
          </code>
        </pre>
      </div>
    );
  },
);

MarkdownCodeBlock.displayName = "MarkdownCodeBlock";
