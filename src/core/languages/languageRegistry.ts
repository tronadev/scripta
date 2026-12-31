import type { Extension } from "@codemirror/state";
import type {
  CsvHighlightOptions,
  JsonExtensionOptions,
  MarkdownExtensionOptions,
  PreviewType,
  SupportedLanguage,
} from "../types/file.types";

export interface LanguageExtensionOptions {
  csv?: CsvHighlightOptions;
  json?: JsonExtensionOptions;
  markdown?: MarkdownExtensionOptions;
}

export type LanguageExtensionFactory = (
  options?: LanguageExtensionOptions,
) => Extension;

export interface LanguageDescriptor {
  id: SupportedLanguage;
  label: string;
  extensions: string[];
  defaultExtension: string;
  defaultPreviewType: PreviewType;
  showInMenu?: boolean;
  loadCodeMirrorExtension?: () => Promise<Extension>;
  loadCodeMirrorExtensionFactory?: () => Promise<LanguageExtensionFactory>;
}

const loadJsExtension = async (typescript: boolean): Promise<Extension> => {
  const { javascript } = await import("@codemirror/lang-javascript");
  return javascript({ jsx: true, typescript });
};

const loadHtmlExtension = async (): Promise<Extension> => {
  const { html } = await import("@codemirror/lang-html");
  return html();
};

const loadMarkupWithColorSwatches = async (): Promise<Extension> => {
  const [{ html }, { cssColorSwatchExtension }] = await Promise.all([
    import("@codemirror/lang-html"),
    import("../../features/editor/services/cssColorSwatch"),
  ]);
  return [html(), cssColorSwatchExtension];
};

/**
 * Single declarative source of truth for supported languages (OCP).
 * To add a new language, register its descriptor here.
 */
export const LANGUAGE_REGISTRY: Record<SupportedLanguage, LanguageDescriptor> =
  {
    markdown: {
      id: "markdown",
      label: "MARKDOWN",
      extensions: ["md", "markdown"],
      defaultExtension: "md",
      defaultPreviewType: "markdown",
      showInMenu: true,
      loadCodeMirrorExtensionFactory: async () => {
        const { markdownExtension } = await import(
          "../../features/editor/services/markdownExtension"
        );
        return (options?: LanguageExtensionOptions) =>
          markdownExtension(options?.markdown);
      },
    },
    csv: {
      id: "csv",
      label: "CSV / TSV",
      extensions: ["csv", "tsv"],
      defaultExtension: "csv",
      defaultPreviewType: "csv",
      showInMenu: true,
      loadCodeMirrorExtensionFactory: async () => {
        const { csvHighlightExtension } = await import(
          "../../features/editor/services/csvHighlight"
        );
        return (options?: LanguageExtensionOptions) =>
          csvHighlightExtension(options?.csv);
      },
    },
    html: {
      id: "html",
      label: "HTML",
      extensions: ["html", "htm"],
      defaultExtension: "html",
      defaultPreviewType: "html",
      showInMenu: true,
      loadCodeMirrorExtension: loadMarkupWithColorSwatches,
    },
    javascript: {
      id: "javascript",
      label: "JAVASCRIPT",
      extensions: ["js", "jsx", "mjs", "cjs"],
      defaultExtension: "js",
      defaultPreviewType: "console",
      showInMenu: true,
      loadCodeMirrorExtension: () => loadJsExtension(false),
    },
    typescript: {
      id: "typescript",
      label: "TYPESCRIPT",
      extensions: ["ts", "tsx", "mts", "cts"],
      defaultExtension: "ts",
      defaultPreviewType: "console",
      showInMenu: true,
      loadCodeMirrorExtension: () => loadJsExtension(true),
    },
    css: {
      id: "css",
      label: "CSS",
      extensions: ["css", "scss", "less"],
      defaultExtension: "css",
      defaultPreviewType: "css",
      showInMenu: true,
      loadCodeMirrorExtension: async () => {
        const { cssExtension } = await import(
          "../../features/editor/services/cssExtension"
        );
        return cssExtension();
      },
    },
    json: {
      id: "json",
      label: "JSON",
      extensions: ["json"],
      defaultExtension: "json",
      defaultPreviewType: "json",
      showInMenu: true,
      loadCodeMirrorExtensionFactory: async () => {
        const { createJsonExtension } = await import(
          "../../features/editor/services/jsonExtension"
        );
        return (options) => createJsonExtension(options?.json);
      },
    },
    python: {
      id: "python",
      label: "PYTHON",
      extensions: ["py"],
      defaultExtension: "py",
      defaultPreviewType: "console",
      showInMenu: true,
      loadCodeMirrorExtension: async () => {
        const { python } = await import("@codemirror/lang-python");
        return python();
      },
    },
    svg: {
      id: "svg",
      label: "SVG",
      extensions: ["svg"],
      defaultExtension: "svg",
      defaultPreviewType: "svg",
      showInMenu: true,
      loadCodeMirrorExtension: async () => {
        const { svgExtension } = await import(
          "../../features/editor/services/svgExtension"
        );
        return svgExtension();
      },
    },
    mermaid: {
      id: "mermaid",
      label: "MERMAID",
      extensions: ["mmd", "mermaid"],
      defaultExtension: "mmd",
      defaultPreviewType: "mermaid",
      showInMenu: true,
      loadCodeMirrorExtension: async () => {
        const { mermaidExtension } = await import(
          "../../features/editor/services/mermaidExtension"
        );
        return mermaidExtension();
      },
    },
    latex: {
      id: "latex",
      label: "LATEX",
      extensions: ["tex", "latex", "sty", "cls"],
      defaultExtension: "tex",
      defaultPreviewType: "latex",
      showInMenu: true,
      loadCodeMirrorExtension: async () => {
        const { latexExtension } = await import(
          "../../features/editor/services/latexExtension"
        );
        return latexExtension();
      },
    },
    xml: {
      id: "xml",
      label: "XML",
      extensions: ["xml"],
      defaultExtension: "xml",
      defaultPreviewType: "none",
      showInMenu: false,
      loadCodeMirrorExtension: loadHtmlExtension,
    },
    yaml: {
      id: "yaml",
      label: "YAML",
      extensions: ["yml", "yaml"],
      defaultExtension: "yml",
      defaultPreviewType: "none",
      showInMenu: false,
    },
    sql: {
      id: "sql",
      label: "SQL",
      extensions: ["sql"],
      defaultExtension: "sql",
      defaultPreviewType: "none",
      showInMenu: false,
    },
    plaintext: {
      id: "plaintext",
      label: "PLAIN TEXT",
      extensions: ["txt", "text", "log", "ini", "conf"],
      defaultExtension: "txt",
      defaultPreviewType: "text",
      showInMenu: true,
    },
    other: {
      id: "other",
      label: "OTHER...",
      extensions: [],
      defaultExtension: "txt",
      defaultPreviewType: "none",
      showInMenu: true,
    },
  };

const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "ico",
]);

const EXTENSION_LOOKUP = new Map<string, LanguageDescriptor>();
for (const descriptor of Object.values(LANGUAGE_REGISTRY)) {
  for (const ext of descriptor.extensions) {
    EXTENSION_LOOKUP.set(ext.toLowerCase(), descriptor);
  }
}

export function resolveLanguageByExtension(ext: string): {
  language: SupportedLanguage;
  previewType: PreviewType;
} {
  const normalized = ext.toLowerCase();
  if (IMAGE_EXTENSIONS.has(normalized)) {
    return { language: "plaintext", previewType: "image" };
  }
  const matched = EXTENSION_LOOKUP.get(normalized);
  if (matched) {
    return {
      language: matched.id,
      previewType: matched.defaultPreviewType,
    };
  }
  return { language: "other", previewType: "none" };
}

export function getMenuLanguageDescriptors(): LanguageDescriptor[] {
  return Object.values(LANGUAGE_REGISTRY).filter((d) => d.showInMenu);
}

const codeMirrorFactoryCache = new Map<
  SupportedLanguage,
  LanguageExtensionFactory
>();

export function isLanguageExtensionConfigurable(
  lang: SupportedLanguage,
): boolean {
  return Boolean(LANGUAGE_REGISTRY[lang]?.loadCodeMirrorExtensionFactory);
}

export async function loadLanguageCodeMirrorExtension(
  lang: SupportedLanguage,
  options?: LanguageExtensionOptions,
): Promise<Extension> {
  const cached = codeMirrorFactoryCache.get(lang);
  if (cached) return cached(options);

  const descriptor = LANGUAGE_REGISTRY[lang];
  if (descriptor?.loadCodeMirrorExtensionFactory) {
    const factory = await descriptor.loadCodeMirrorExtensionFactory();
    codeMirrorFactoryCache.set(lang, factory);
    return factory(options);
  }

  const ext: Extension = descriptor?.loadCodeMirrorExtension
    ? await descriptor.loadCodeMirrorExtension()
    : [];
  const staticFactory: LanguageExtensionFactory = () => ext;
  codeMirrorFactoryCache.set(lang, staticFactory);
  return ext;
}

export function getCachedLanguageCodeMirrorExtension(
  lang: SupportedLanguage,
  options?: LanguageExtensionOptions,
): Extension {
  const cached = codeMirrorFactoryCache.get(lang);
  return cached ? cached(options) : [];
}
