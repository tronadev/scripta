import React from "react";

export interface MarkdownHtmlBlockProps {
  html: string;
}

/**
 * Renders a sanitized Markdown HTML slice inside a `display: contents` wrapper
 * so margin collapsing and `[data-source-line]` scroll anchors stay identical
 * to a flat document while still memoizing unchanged sections.
 */
export const MarkdownHtmlBlock: React.FC<MarkdownHtmlBlockProps> = React.memo(
  ({ html }) => {
    return (
      <div
        className="md-html-block"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  },
);

MarkdownHtmlBlock.displayName = "MarkdownHtmlBlock";
