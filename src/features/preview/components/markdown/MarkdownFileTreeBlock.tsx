import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TabIconTheme } from "../../../../core/types/file.types";
import { getFileIconConfig } from "../../../../core/constants/fileTypeIcons";
import { detectLanguageFromFilename } from "../../../../core/utils/fileDetection";
import type {
  FileTreeNode,
  FileTreeParseResult,
} from "../../services/fileTreeParser";

// Static Material Design SVG paths for folder icons.
const MDI_FOLDER_CLOSED =
  "M10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6H12L10,4Z";
const MDI_FOLDER_OPEN =
  "M19,20H4C2.89,20 2,19.1 2,18V6C2,4.89 2.89,4 4,4H10L12,6H19A2,2 0 0,1 21,8H21L4,8V18L6.14,10H23.21L20.93,18.5C20.7,19.37 19.92,20 19,20Z";

function resolveFolderColor(tabIconTheme: TabIconTheme): string {
  if (tabIconTheme === "accent") return "var(--accent)";
  if (tabIconTheme === "monochrome") return "var(--text-main)";
  return "var(--accent-yellow)";
}

function formatMetaSummary(folders: number, files: number): string {
  const parts: string[] = [];
  if (folders > 0) {
    parts.push(`${folders} ${folders === 1 ? "folder" : "folders"}`);
  }
  if (files > 0) {
    parts.push(`${files} ${files === 1 ? "file" : "files"}`);
  }
  return parts.join(", ");
}

function countDescendants(node: FileTreeNode): number {
  let count = 0;
  for (const child of node.children) {
    count += 1 + countDescendants(child);
  }
  return count;
}

function collectCollapsiblePaths(
  nodes: readonly FileTreeNode[],
  prefix = "",
  out: string[] = [],
): string[] {
  nodes.forEach((node, idx) => {
    if (node.kind === "folder" && node.children.length > 0) {
      const path = `${prefix}${idx}/${node.name}`;
      out.push(path);
      collectCollapsiblePaths(node.children, `${path}>`, out);
    }
  });
  return out;
}

interface TreeListProps {
  nodes: readonly FileTreeNode[];
  pathPrefix: string;
  isRoot: boolean;
  tabIconTheme: TabIconTheme;
  collapsedPaths: ReadonlySet<string>;
  onToggleFolder: (path: string) => void;
}

const TreeList: React.FC<TreeListProps> = ({
  nodes,
  pathPrefix,
  isRoot,
  tabIconTheme,
  collapsedPaths,
  onToggleFolder,
}) => {
  const folderColor = resolveFolderColor(tabIconTheme);

  return (
    <ul
      className={isRoot ? "md-tree-list md-tree-root" : "md-tree-list"}
      role={isRoot ? "tree" : "group"}
    >
      {nodes.map((node, idx) => {
        const nodePath = `${pathPrefix}${idx}/${node.name}`;
        const hasChildren = node.children.length > 0;
        const isCollapsed = hasChildren && collapsedPaths.has(nodePath);

        if (node.kind === "folder") {
          return (
            <li
              key={nodePath}
              className="md-tree-item"
              role="treeitem"
              data-node-kind="folder"
              data-collapsed={isCollapsed ? "true" : undefined}
              aria-expanded={hasChildren ? !isCollapsed : undefined}
            >
              {hasChildren ? (
                <button
                  type="button"
                  className="md-tree-row md-tree-folder-btn"
                  aria-expanded={!isCollapsed}
                  onClick={() => onToggleFolder(nodePath)}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="md-tree-chevron"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.25}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                  <span
                    className="md-tree-icon"
                    data-icon-role="folder"
                    style={{ color: folderColor }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="md-tree-icon-svg md-tree-icon-open"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={MDI_FOLDER_OPEN} />
                    </svg>
                    <svg
                      viewBox="0 0 24 24"
                      className="md-tree-icon-svg md-tree-icon-closed"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={MDI_FOLDER_CLOSED} />
                    </svg>
                  </span>
                  <span className="md-tree-folder-name">{node.name}</span>
                  <span className="md-tree-collapsed-count" aria-hidden="true">
                    {countDescendants(node)}
                  </span>
                  {node.comment && (
                    <span className="md-tree-comment">{node.comment}</span>
                  )}
                </button>
              ) : (
                <div className="md-tree-row md-tree-folder-row">
                  <span className="md-tree-chevron-spacer" aria-hidden="true" />
                  <span
                    className="md-tree-icon"
                    data-icon-role="folder"
                    style={{ color: folderColor }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="md-tree-icon-svg md-tree-icon-open"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={MDI_FOLDER_OPEN} />
                    </svg>
                    <svg
                      viewBox="0 0 24 24"
                      className="md-tree-icon-svg md-tree-icon-closed"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d={MDI_FOLDER_CLOSED} />
                    </svg>
                  </span>
                  <span className="md-tree-folder-name">{node.name}</span>
                  {node.comment && (
                    <span className="md-tree-comment">{node.comment}</span>
                  )}
                </div>
              )}
              {hasChildren && (
                <TreeList
                  nodes={node.children}
                  pathPrefix={`${nodePath}>`}
                  isRoot={false}
                  tabIconTheme={tabIconTheme}
                  collapsedPaths={collapsedPaths}
                  onToggleFolder={onToggleFolder}
                />
              )}
            </li>
          );
        }

        const detected = detectLanguageFromFilename(node.name);
        const iconConfig = getFileIconConfig(
          detected.language,
          detected.previewType,
          node.name,
          tabIconTheme,
        );

        return (
          <li
            key={nodePath}
            className="md-tree-item"
            role="treeitem"
            data-node-kind="file"
          >
            <div className="md-tree-row md-tree-file-row">
              <span className="md-tree-chevron-spacer" aria-hidden="true" />
              <span
                className="md-tree-icon"
                data-icon-role="file"
                data-file-name={node.name}
                style={{ color: iconConfig.color }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="md-tree-icon-svg"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d={iconConfig.path} />
                </svg>
              </span>
              <span className="md-tree-file-name">{node.name}</span>
              {node.comment && (
                <span className="md-tree-comment">{node.comment}</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

export interface MarkdownFileTreeBlockProps {
  lang: string;
  rawText: string;
  parsed: FileTreeParseResult;
  sourceLine: number;
  tabIconTheme: TabIconTheme;
}

/**
 * Interactive, collapsible React File Tree block.
 * Because each block keeps a stable reconciled React key, folder collapse state
 * and Raw/Tree toggle persist seamlessly when unrelated sections of the document change.
 */
export const MarkdownFileTreeBlock: React.FC<MarkdownFileTreeBlockProps> =
  React.memo(({ lang, rawText, parsed, sourceLine, tabIconTheme }) => {
    const [collapsedPaths, setCollapsedPaths] = useState<ReadonlySet<string>>(
      () => new Set(),
    );
    const [showRaw, setShowRaw] = useState(false);
    const [copied, setCopied] = useState(false);
    const resetTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
      };
    }, []);

    const collapsiblePaths = useMemo(
      () => collectCollapsiblePaths(parsed.nodes),
      [parsed.nodes],
    );
    const allCollapsed =
      collapsiblePaths.length > 0 &&
      collapsiblePaths.every((p) => collapsedPaths.has(p));

    const summaryText = formatMetaSummary(
      parsed.stats.folders,
      parsed.stats.files,
    );

    const handleToggleFolder = useCallback((path: string) => {
      setCollapsedPaths((prev) => {
        const next = new Set(prev);
        if (next.has(path)) {
          next.delete(path);
        } else {
          next.add(path);
        }
        return next;
      });
    }, []);

    const handleToggleAll = useCallback(() => {
      setCollapsedPaths(() =>
        allCollapsed ? new Set() : new Set(collapsiblePaths),
      );
    }, [allCollapsed, collapsiblePaths]);

    const handleCopy = useCallback(() => {
      if (!navigator.clipboard?.writeText) return;
      void navigator.clipboard.writeText(rawText).then(() => {
        setCopied(true);
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
          setCopied(false);
          resetTimerRef.current = null;
        }, 1500);
      });
    }, [rawText]);

    return (
      <div
        className="md-code-block md-tree-block"
        data-file-tree-block="true"
        data-icon-theme={tabIconTheme}
        data-source-line={sourceLine}
      >
        <div className="md-code-header" data-no-print="true">
          <div className="md-tree-title-group">
            <span>File Tree</span>
            {summaryText && <span className="md-tree-meta">{summaryText}</span>}
          </div>
          <div className="md-tree-header-actions">
            {collapsiblePaths.length > 0 && (
              <button
                type="button"
                className="md-copy-btn"
                hidden={showRaw}
                aria-label={
                  allCollapsed ? "Expand all folders" : "Collapse all folders"
                }
                onClick={handleToggleAll}
              >
                {allCollapsed ? "Expand All" : "Collapse All"}
              </button>
            )}
            <button
              type="button"
              className="md-copy-btn"
              aria-pressed={showRaw}
              aria-label={
                showRaw ? "Show rendered file tree" : "Show raw tree text"
              }
              onClick={() => setShowRaw((v) => !v)}
            >
              {showRaw ? "Tree" : "Raw"}
            </button>
            <button
              type="button"
              className="md-copy-btn"
              data-copied={copied ? "true" : undefined}
              aria-label="Copy file tree"
              onClick={handleCopy}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
        <div className="md-tree-view" hidden={showRaw}>
          <TreeList
            nodes={parsed.nodes}
            pathPrefix=""
            isRoot={true}
            tabIconTheme={tabIconTheme}
            collapsedPaths={collapsedPaths}
            onToggleFolder={handleToggleFolder}
          />
        </div>
        <pre hidden={!showRaw}>
          <code className={lang ? `language-${lang}` : undefined}>
            {rawText}
          </code>
        </pre>
      </div>
    );
  });

MarkdownFileTreeBlock.displayName = "MarkdownFileTreeBlock";
