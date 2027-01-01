/**
 * Print utility for Scripta Preview Panel.
 * Clones the live element into a detached print container attached to document.body,
 * with print-optimized styles. This bypasses all CSS layout / flexbox constraints
 * of the application layout without affecting the on-screen UI, ensuring all content
 * paginates cleanly across multiple sheets.
 */

export interface PrintElementOptions {
  /** Temporary document.title shown in browser print headers and Save-to-PDF filename. */
  title?: string;
  /** Optional additional CSS rules injected inside @media print. */
  extraCss?: string;
}

let activePrintCleanup: (() => void) | null = null;

export function printLiveElement(
  element: HTMLElement,
  options: PrintElementOptions = {},
): void {
  // Clean up any lingering print containers/styles from previous invocations
  if (activePrintCleanup) {
    activePrintCleanup();
  }

  // Clone the element deeply so we can print it outside the cramped app flex layout
  const clone = element.cloneNode(true) as HTMLElement;
  const containerId = `scripta-print-sandbox-${Date.now()}`;
  clone.id = containerId;
  clone.setAttribute("data-scripta-print-root", "true");

  // Add the sandbox container directly to body
  document.body.appendChild(clone);

  // Inject @media print styles
  const styleEl = document.createElement("style");
  styleEl.setAttribute("data-scripta-print-style", "true");
  styleEl.textContent = `
    /* Sandbox is completely hidden on screen */
    #${containerId} {
      display: none;
    }

    @media print {
      /* Force browser to print colors and backgrounds accurately */
      *, *::before, *::after {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        color-adjust: exact !important;
      }

      /* Page margins */
      @page {
        margin: 12mm;
        size: auto;
      }

      /* Critical pagination reset: undo app-shell height: 100%; overflow: hidden */
      html,
      body {
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        width: auto !important;
        overflow: visible !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #0f172a !important;
        position: static !important;
        color-scheme: light !important;
      }

      /* Hide the entire application DOM when printing */
      body > *:not(#${containerId}) {
        display: none !important;
      }

      /* Display our detached clone as the sole content of the printed page */
      #${containerId} {
        display: block !important;
        position: static !important;
        width: 100% !important;
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        color: #0f172a !important;
      }

      /* Targeted layout/scroll container reset (preserves fixed sizes of checkboxes & icons) */
      #${containerId} > div,
      #${containerId} .overflow-auto,
      #${containerId} .overflow-hidden,
      #${containerId} .overflow-x-auto,
      #${containerId} .overflow-y-auto,
      #${containerId} .h-full,
      #${containerId} .max-h-full {
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
      }

      /* Remove redundant outer padding and expand readable max-width to fit paper */
      #${containerId} > div.p-6 {
        padding: 0 !important;
      }
      #${containerId} .markdown-preview[data-reading-width="readable"] {
        max-width: none !important;
        margin-inline: 0 !important;
      }

      /* Complete Light semantic token override for crisp ink-on-paper output */
      #${containerId} {
        --bg-app: #ffffff !important;
        --bg-surface: #f8fafc !important;
        --bg-surface-elevated: #f1f5f9 !important;
        --bg-editor: #ffffff !important;
        --bg-preview: #ffffff !important;
        --bg-control: #ffffff !important;
        --bg-modal-pane: #f8fafc !important;
        --bg-tab-hover: #e2e8f0 !important;

        --border-color: #cbd5e1 !important;
        --border-subtle: #e2e8f0 !important;
        --border-popover: #94a3b8 !important;
        --border-active: #1d4ed8 !important;

        --text-main: #0f172a !important;
        --text-muted: #475569 !important;
        --text-subtle: #64748b !important;
        --text-highlight: #020617 !important;
        --text-on-accent: #ffffff !important;

        --accent: #15803d !important;
        --accent-hover: #0f766e !important;
        --accent-blue: #1d4ed8 !important;
        --accent-yellow: #b45309 !important;
        --accent-red: #b91c1c !important;
        --accent-purple: #6d28d9 !important;

        --status-info-bg: rgba(29, 78, 216, 0.08) !important;
        --status-info-border: rgba(29, 78, 216, 0.28) !important;
        --status-info-text: #1e40af !important;

        --status-success-bg: rgba(21, 128, 61, 0.08) !important;
        --status-success-border: rgba(21, 128, 61, 0.28) !important;
        --status-success-text: #166534 !important;

        --status-warning-bg: rgba(180, 83, 9, 0.1) !important;
        --status-warning-border: rgba(180, 83, 9, 0.3) !important;
        --status-warning-text: #92400e !important;

        --status-danger-bg: rgba(185, 28, 28, 0.08) !important;
        --status-danger-border: rgba(185, 28, 28, 0.28) !important;
        --status-danger-text: #991b1b !important;
      }

      /* Markdown Prose reset for white paper */
      #${containerId} .prose,
      #${containerId} .prose-invert {
        color: #0f172a !important;
        --tw-prose-body: #0f172a !important;
        --tw-prose-headings: #020617 !important;
        --tw-prose-links: #1d4ed8 !important;
        --tw-prose-bold: #020617 !important;
        --tw-prose-counters: #475569 !important;
        --tw-prose-bullets: #475569 !important;
        --tw-prose-hr: #cbd5e1 !important;
        --tw-prose-quotes: #334155 !important;
        --tw-prose-quote-borders: #15803d !important;
        --tw-prose-code: #0f5132 !important;
        --tw-prose-pre-code: #0f172a !important;
        --tw-prose-pre-bg: #f8fafc !important;
        --tw-prose-th-borders: #cbd5e1 !important;
        --tw-prose-td-borders: #e2e8f0 !important;
      }

      /* Crisp inline code and wrapped code blocks */
      #${containerId} code:not(pre code) {
        color: #0f5132 !important;
        background-color: #f1f5f9 !important;
        border-color: #cbd5e1 !important;
      }
      #${containerId} pre,
      #${containerId} pre code {
        white-space: pre-wrap !important;
        overflow-wrap: anywhere !important;
        word-break: break-word !important;
      }
      #${containerId} .md-code-block {
        background-color: #f8fafc !important;
        border-color: #cbd5e1 !important;
      }

      /* Hide interactive controls in print */
      #${containerId} .no-print,
      #${containerId} [data-no-print="true"],
      #${containerId} [data-mermaid-toolbar="true"] {
        display: none !important;
      }

      /* Headings never orphaned at bottom of page */
      #${containerId} h1,
      #${containerId} h2,
      #${containerId} h3,
      #${containerId} h4,
      #${containerId} h5,
      #${containerId} h6 {
        break-after: avoid;
        page-break-after: avoid;
      }

      /* Keep compact atomic blocks intact across page breaks */
      #${containerId} blockquote,
      #${containerId} .md-alert,
      #${containerId} figure,
      #${containerId} [data-mermaid-block="true"],
      #${containerId} .katex-display,
      #${containerId} tr,
      #${containerId} img {
        break-inside: avoid;
        page-break-inside: avoid;
      }

      /* Preserve legible dark surface when user explicitly picks dark Mermaid theme */
      #${containerId} [data-mermaid-dark-print="true"] {
        background-color: #1e1e2e !important;
        border-radius: 0.5rem !important;
        padding: 1rem !important;
      }

      /* Table printing optimizations */
      #${containerId} table {
        width: 100% !important;
        border-collapse: collapse !important;
        page-break-inside: auto;
      }
      #${containerId} thead {
        display: table-header-group;
      }
      #${containerId} tfoot {
        display: table-footer-group;
      }
      #${containerId} th,
      #${containerId} td {
        border: 1px solid #cbd5e1 !important;
      }
      #${containerId} thead th {
        background-color: #f1f5f9 !important;
        color: #0f172a !important;
        border-bottom: 2px solid #94a3b8 !important;
      }

      /* SVG / Mermaid / Image sizing */
      #${containerId} svg {
        max-width: 100% !important;
      }
      #${containerId} [data-mermaid-diagram="true"] svg,
      #${containerId} [data-print-vector="true"] svg {
        height: auto !important;
      }
      #${containerId} img {
        max-width: 100% !important;
        height: auto !important;
      }

      /* LaTeX paper article container */
      #${containerId} article {
        box-shadow: none !important;
        border: none !important;
        padding: 0 !important;
        max-width: 100% !important;
        background: #ffffff !important;
      }

      /* KaTeX math print styling */
      #${containerId} .katex {
        color: #0f172a !important;
        font-size: 1.05em !important;
      }

      ${options.extraCss ?? ""}
    }
  `;

  document.head.appendChild(styleEl);

  const previousTitle = document.title;
  if (options.title) {
    document.title = options.title;
  }

  let mediaQueryList: MediaQueryList | null = null;
  const handleMediaChange = (e: MediaQueryListEvent) => {
    if (!e.matches) {
      cleanup();
    }
  };

  const cleanup = () => {
    if (options.title) {
      document.title = previousTitle;
    }
    if (document.body.contains(clone)) {
      document.body.removeChild(clone);
    }
    if (document.head.contains(styleEl)) {
      document.head.removeChild(styleEl);
    }
    window.removeEventListener("afterprint", cleanup);
    mediaQueryList?.removeEventListener?.("change", handleMediaChange);
    activePrintCleanup = null;
  };

  activePrintCleanup = cleanup;
  window.addEventListener("afterprint", cleanup);

  if (typeof window.matchMedia === "function") {
    mediaQueryList = window.matchMedia("print");
    mediaQueryList.addEventListener?.("change", handleMediaChange);
  }

  // Invoke native browser print
  window.print();
}
