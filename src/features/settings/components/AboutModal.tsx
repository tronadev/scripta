import React from "react";
import {
  Info,
  ExternalLink,
  FileCode2,
  Layers,
  FolderOpen,
  Terminal,
  Cloud,
} from "lucide-react";
import { ModalWrapper } from "../../../shared/components/ModalWrapper";
import {
  APP_NAME,
  APP_VERSION,
  APP_REPOSITORY,
  LEGAL_LINKS,
  DONATE_LINKS,
} from "../../../core/constants/app";
import { isRunningStandalone } from "../services/pwaInstallService";

interface OpenSourceLib {
  name: string;
  url: string;
}

const libs: OpenSourceLib[] = [
  { name: "CodeMirror 6", url: "https://codemirror.net/" },
  { name: "React 19", url: "https://react.dev/" },
  { name: "Zustand", url: "https://zustand.docs.pmnd.rs/" },
  { name: "Marked", url: "https://marked.js.org/" },
  { name: "KaTeX", url: "https://katex.org/" },
  { name: "Mermaid", url: "https://mermaid.js.org/" },
  { name: "DOMPurify", url: "https://github.com/cure53/DOMPurify" },
  { name: "dnd-kit", url: "https://dndkit.com/" },
  { name: "Tailwind CSS", url: "https://tailwindcss.com/" },
  { name: "Lucide Icons", url: "https://lucide.dev/" },
  { name: "idb", url: "https://github.com/jakearchibald/idb" },
  { name: "fflate", url: "https://github.com/101arrowz/fflate" },
  {
    name: "kaomoji-collection",
    url: "https://github.com/kaomojiya-collection/kaomoji-collection",
  },
  { name: "asciilib", url: "https://github.com/iansinnott/asciilib" },
  { name: "node-kaomoji", url: "https://github.com/omnidan/node-kaomoji" },
];

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenUpdateModal?: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  onOpenUpdateModal,
}) => {
  const isStandalone = isRunningStandalone();

  return (
    <ModalWrapper
      isOpen={isOpen}
      onClose={onClose}
      title={`About ${APP_NAME}`}
      icon={<Info className="w-4 h-4 text-[var(--accent)]" />}
      maxWidthClass="max-w-xl"
      containerHeightClass="h-auto max-h-[85vh]"
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-[0.6875rem] text-[var(--text-muted)]">
            © {new Date().getFullYear()} TronaDev. Open Source under Apache 2.0
            License.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded text-xs font-medium bg-[var(--bg-surface)] hover:bg-[var(--bg-tab-hover)] border border-[var(--border-color)] text-[var(--text-main)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="p-6 space-y-5 text-xs text-[var(--text-main)]">
        {/* App Header Section */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-[var(--border-color)]">
          <img
            src="/icon.svg"
            alt={APP_NAME}
            className="w-12 h-12 object-contain shrink-0"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-[var(--text-highlight)]">
                {APP_NAME}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[0.625rem] font-mono font-medium bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30">
                v{APP_VERSION}
              </span>
              {isStandalone && (
                <span className="text-[0.625rem] text-[var(--status-success-text)] font-medium">
                  (Installed App)
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              High-performance hybrid text editor & live document viewer.
            </p>
          </div>
        </div>

        {/* Core Capabilities - Clean typography list without card boxes */}
        <div className="space-y-2.5">
          <div className="text-[0.6875rem] font-semibold text-[var(--text-highlight)] uppercase tracking-wider">
            Features & Technologies
          </div>

          <ul className="space-y-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
            <li className="flex items-start gap-2.5">
              <FileCode2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  CodeMirror 6 Core:
                </strong>{" "}
                Live reconfiguration, multi-language syntax support,
                configurable word wrap, and code folding.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Layers className="w-4 h-4 text-[var(--accent-blue)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Live Document Viewers:
                </strong>{" "}
                Instant Markdown rendering with KaTeX math, Mermaid diagrams,
                SVG previews, and HTML sandbox.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <FolderOpen className="w-4 h-4 text-[var(--status-warning-text)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Native File System Access:
                </strong>{" "}
                Direct disk read/write with legacy file picker fallback and
                local auto-save for session recovery.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Cloud className="w-4 h-4 text-[var(--accent-blue)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Cloud Sync & Tab Groups:
                </strong>{" "}
                Zero-knowledge encrypted workspace sync with Dropbox and GitHub,
                plus organized tab groups.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Terminal className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <span>
                <strong className="text-[var(--text-main)] font-medium">
                  Scripting & Shortcuts:
                </strong>{" "}
                Built-in script runner and fully customizable Shortcut Mapper.
              </span>
            </li>
          </ul>
        </div>

        {/* Open Source Libraries & Technologies */}
        <div className="space-y-2">
          <div className="text-[0.6875rem] font-semibold text-[var(--text-highlight)] uppercase tracking-wider">
            Open Source Libraries
          </div>
          <div className="flex flex-wrap gap-1.5">
            {libs.map((lib) => (
              <a
                key={lib.name}
                href={lib.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-toolbar)] text-[0.6875rem] text-[var(--text-muted)] hover:text-[var(--text-highlight)] hover:border-[var(--border-color)] hover:underline transition-colors"
              >
                {lib.name}
              </a>
            ))}
          </div>
        </div>

        {/* Links & Community */}
        <div className="pt-2 border-t border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <a
              href={APP_REPOSITORY}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-highlight)] transition-colors"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span>GitHub</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>

            <a
              href={LEGAL_LINKS.TERMS}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-highlight)] transition-colors"
            >
              <span>Terms</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>

            <a
              href={LEGAL_LINKS.PRIVACY}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-highlight)] transition-colors"
            >
              <span>Privacy</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>

            <a
              href={DONATE_LINKS.AUTHOR_DONATE}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-rose-400 transition-colors"
            >
              <span>Donate</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
            </a>
          </div>

          {onOpenUpdateModal && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpdateModal();
              }}
              className="text-xs text-[var(--accent)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Check for updates</span>
              <span>→</span>
            </button>
          )}
        </div>
      </div>
    </ModalWrapper>
  );
};
