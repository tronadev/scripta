import type { TabIconTheme } from "../../../core/types/file.types";
import { getFileIconConfig } from "../../../core/constants/fileTypeIcons";
import { detectLanguageFromFilename } from "../../../core/utils/fileDetection";
import {
  isExplicitFileTreeLanguage,
  parseFileTree,
  shouldRenderAsFileTree,
  type FileTreeNode,
} from "./fileTreeParser";
import type { MarkdownBlockEnhancer } from "./markdownBlockEnhancers";

const SVG_NS = "http://www.w3.org/2000/svg";

// Static Material Design SVG icon paths (zero dynamic HTML injection).
const MDI_FOLDER_CLOSED =
  "M10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6H12L10,4Z";
const MDI_FOLDER_OPEN =
  "M19,20H4C2.89,20 2,19.1 2,18V6C2,4.89 2.89,4 4,4H10L12,6H19A2,2 0 0,1 21,8H21L4,8V18L6.14,10H23.21L20.93,18.5C20.7,19.37 19.92,20 19,20Z";
const CHEVRON_DOWN_PATH = "M6 9l6 6 6-6";

function resolveFolderColor(tabIconTheme: TabIconTheme): string {
  if (tabIconTheme === "accent") return "var(--accent)";
  if (tabIconTheme === "monochrome") return "var(--text-main)";
  return "var(--accent-yellow)";
}

function createStaticSvg(
  pathData: string,
  className: string,
  options?: { fill?: string; stroke?: string; viewBox?: string },
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", options?.viewBox ?? "0 0 24 24");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathData);

  if (options?.stroke) {
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", options.stroke);
    svg.setAttribute("stroke-width", "2.25");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
  } else {
    svg.setAttribute("fill", options?.fill ?? "currentColor");
  }

  svg.appendChild(path);
  return svg;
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

function buildTreeList(
  nodes: FileTreeNode[],
  tabIconTheme: TabIconTheme,
  isRoot: boolean,
): HTMLUListElement {
  const ul = document.createElement("ul");
  ul.className = isRoot ? "md-tree-list md-tree-root" : "md-tree-list";
  ul.setAttribute("role", isRoot ? "tree" : "group");

  const folderColor = resolveFolderColor(tabIconTheme);

  for (const node of nodes) {
    const li = document.createElement("li");
    li.className = "md-tree-item";
    li.setAttribute("role", "treeitem");

    const hasChildren = node.children.length > 0;

    if (node.kind === "folder") {
      li.dataset.nodeKind = "folder";
      if (hasChildren) {
        li.setAttribute("aria-expanded", "true");
      }

      const row = document.createElement(hasChildren ? "button" : "div");
      if (row instanceof HTMLButtonElement) {
        row.type = "button";
        row.className = "md-tree-row md-tree-folder-btn";
        row.setAttribute("aria-expanded", "true");
      } else {
        row.className = "md-tree-row md-tree-folder-row";
      }

      if (hasChildren) {
        const chevron = createStaticSvg(CHEVRON_DOWN_PATH, "md-tree-chevron", {
          stroke: "currentColor",
        });
        row.appendChild(chevron);
      } else {
        const spacer = document.createElement("span");
        spacer.className = "md-tree-chevron-spacer";
        spacer.setAttribute("aria-hidden", "true");
        row.appendChild(spacer);
      }

      const iconWrap = document.createElement("span");
      iconWrap.className = "md-tree-icon";
      iconWrap.dataset.iconRole = "folder";
      iconWrap.style.color = folderColor;
      iconWrap.appendChild(
        createStaticSvg(MDI_FOLDER_OPEN, "md-tree-icon-svg md-tree-icon-open", {
          fill: "currentColor",
        }),
      );
      iconWrap.appendChild(
        createStaticSvg(
          MDI_FOLDER_CLOSED,
          "md-tree-icon-svg md-tree-icon-closed",
          { fill: "currentColor" },
        ),
      );
      row.appendChild(iconWrap);

      const nameEl = document.createElement("span");
      nameEl.className = "md-tree-folder-name";
      nameEl.textContent = node.name;
      row.appendChild(nameEl);

      if (hasChildren) {
        const collapsedCount = document.createElement("span");
        collapsedCount.className = "md-tree-collapsed-count";
        collapsedCount.textContent = String(countDescendants(node));
        collapsedCount.setAttribute("aria-hidden", "true");
        row.appendChild(collapsedCount);
      }

      if (node.comment) {
        const commentEl = document.createElement("span");
        commentEl.className = "md-tree-comment";
        commentEl.textContent = node.comment;
        row.appendChild(commentEl);
      }

      li.appendChild(row);
      if (hasChildren) {
        li.appendChild(buildTreeList(node.children, tabIconTheme, false));
      }
    } else {
      li.dataset.nodeKind = "file";
      const row = document.createElement("div");
      row.className = "md-tree-row md-tree-file-row";

      const spacer = document.createElement("span");
      spacer.className = "md-tree-chevron-spacer";
      spacer.setAttribute("aria-hidden", "true");
      row.appendChild(spacer);

      const detected = detectLanguageFromFilename(node.name);
      const iconConfig = getFileIconConfig(
        detected.language,
        detected.previewType,
        node.name,
        tabIconTheme,
      );
      const iconWrap = document.createElement("span");
      iconWrap.className = "md-tree-icon";
      iconWrap.dataset.iconRole = "file";
      iconWrap.dataset.fileName = node.name;
      iconWrap.style.color = iconConfig.color;
      iconWrap.appendChild(
        createStaticSvg(iconConfig.path, "md-tree-icon-svg", {
          fill: "currentColor",
        }),
      );
      row.appendChild(iconWrap);

      const nameEl = document.createElement("span");
      nameEl.className = "md-tree-file-name";
      nameEl.textContent = node.name;
      row.appendChild(nameEl);

      if (node.comment) {
        const commentEl = document.createElement("span");
        commentEl.className = "md-tree-comment";
        commentEl.textContent = node.comment;
        row.appendChild(commentEl);
      }

      li.appendChild(row);
    }

    ul.appendChild(li);
  }

  return ul;
}

function updateWrapperIconTheme(
  wrapper: HTMLElement,
  tabIconTheme: TabIconTheme,
): void {
  const folderColor = resolveFolderColor(tabIconTheme);
  wrapper
    .querySelectorAll<HTMLElement>('[data-icon-role="folder"]')
    .forEach((el) => {
      el.style.color = folderColor;
    });
  wrapper
    .querySelectorAll<HTMLElement>('[data-icon-role="file"]')
    .forEach((el) => {
      const fileName = el.dataset.fileName ?? "";
      const detected = detectLanguageFromFilename(fileName);
      const iconConfig = getFileIconConfig(
        detected.language,
        detected.previewType,
        fileName,
        tabIconTheme,
      );
      el.style.color = iconConfig.color;
    });
  wrapper.dataset.iconTheme = tabIconTheme;
}

function preserveSourceLine(from: Element, to: HTMLElement): void {
  const line = from.getAttribute("data-source-line");
  if (line) {
    to.setAttribute("data-source-line", line);
  }
}

function getCollapsibleFolders(treeView: HTMLElement): HTMLElement[] {
  return Array.from(
    treeView.querySelectorAll<HTMLElement>(
      '.md-tree-item[data-node-kind="folder"]',
    ),
  ).filter((item) => item.querySelector(":scope > .md-tree-list") !== null);
}

function syncCollapseAllButton(
  treeView: HTMLElement,
  collapseAllBtn: HTMLButtonElement | null,
): void {
  if (!collapseAllBtn) return;
  const folders = getCollapsibleFolders(treeView);
  if (folders.length === 0) return;
  const allCollapsed = folders.every((f) => f.dataset.collapsed === "true");
  collapseAllBtn.textContent = allCollapsed ? "Expand All" : "Collapse All";
  collapseAllBtn.setAttribute(
    "aria-label",
    allCollapsed ? "Expand all folders" : "Collapse all folders",
  );
}

/**
 * Enhances explicit `tree` / `filetree` / `dir` fenced blocks and auto-detected
 * Unicode/ASCII directory trees into interactive, collapsible, theme-aware trees
 * with lossless `Tree / Raw` toggle and `Copy` support.
 */
export const fileTreeEnhancer: MarkdownBlockEnhancer = (ctx) => {
  const tabIconTheme: TabIconTheme = ctx.tabIconTheme ?? "vibrant";

  // Refresh icon theme colors on already-mounted wrappers without rebuilding DOM
  const existingWrappers = Array.from(
    ctx.container.querySelectorAll<HTMLElement>('[data-file-tree-block="true"]'),
  );
  for (const wrapper of existingWrappers) {
    if (wrapper.dataset.iconTheme !== tabIconTheme) {
      updateWrapperIconTheme(wrapper, tabIconTheme);
    }
  }

  const preElements = Array.from(
    ctx.container.querySelectorAll<HTMLElement>("pre"),
  );

  for (const pre of preElements) {
    if (pre.closest(".md-code-block")) continue;
    const codeEl = pre.querySelector<HTMLElement>("code");
    if (!codeEl) continue;

    const langMatch = /\blanguage-([a-zA-Z0-9_+#-]+)\b/.exec(
      codeEl.className || "",
    );
    const lang = langMatch ? langMatch[1].toLowerCase() : "";
    if (lang === "mermaid" || lang === "svg") continue;

    const rawText = (codeEl.textContent ?? "").replace(/\n$/, "");
    if (!shouldRenderAsFileTree(lang, rawText)) continue;

    const parsed = parseFileTree(rawText, {
      allowIndentOnly: isExplicitFileTreeLanguage(lang),
    });
    if (!parsed) continue;

    const wrapper = document.createElement("div");
    wrapper.className = "md-code-block md-tree-block";
    wrapper.dataset.fileTreeBlock = "true";
    wrapper.dataset.iconTheme = tabIconTheme;
    preserveSourceLine(pre, wrapper);

    const header = document.createElement("div");
    header.className = "md-code-header";
    header.setAttribute("data-no-print", "true");

    const titleGroup = document.createElement("div");
    titleGroup.className = "md-tree-title-group";
    const titleLabel = document.createElement("span");
    titleLabel.textContent = "File Tree";
    titleGroup.appendChild(titleLabel);

    const summaryText = formatMetaSummary(
      parsed.stats.folders,
      parsed.stats.files,
    );
    if (summaryText) {
      const meta = document.createElement("span");
      meta.className = "md-tree-meta";
      meta.textContent = summaryText;
      titleGroup.appendChild(meta);
    }
    header.appendChild(titleGroup);

    const actions = document.createElement("div");
    actions.className = "md-tree-header-actions";

    const treeView = document.createElement("div");
    treeView.className = "md-tree-view";
    treeView.appendChild(buildTreeList(parsed.nodes, tabIconTheme, true));

    const hasCollapsibleFolders =
      treeView.querySelector(
        '.md-tree-item[data-node-kind="folder"] > .md-tree-list',
      ) !== null;

    let collapseAllBtn: HTMLButtonElement | null = null;
    if (hasCollapsibleFolders) {
      collapseAllBtn = document.createElement("button");
      collapseAllBtn.type = "button";
      collapseAllBtn.className = "md-copy-btn";
      collapseAllBtn.textContent = "Collapse All";
      collapseAllBtn.setAttribute("aria-label", "Collapse all folders");
      collapseAllBtn.addEventListener("click", () => {
        const folders = getCollapsibleFolders(treeView);
        const shouldCollapse = folders.some(
          (f) => f.dataset.collapsed !== "true",
        );
        for (const folder of folders) {
          if (shouldCollapse) {
            folder.dataset.collapsed = "true";
            folder.setAttribute("aria-expanded", "false");
            folder
              .querySelector(":scope > .md-tree-folder-btn")
              ?.setAttribute("aria-expanded", "false");
          } else {
            delete folder.dataset.collapsed;
            folder.setAttribute("aria-expanded", "true");
            folder
              .querySelector(":scope > .md-tree-folder-btn")
              ?.setAttribute("aria-expanded", "true");
          }
        }
        syncCollapseAllButton(treeView, collapseAllBtn);
      });
      actions.appendChild(collapseAllBtn);
    }

    // Event delegation for individual folder collapse/expand
    treeView.addEventListener("click", (e) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>(".md-tree-folder-btn");
      if (!btn) return;
      const item = btn.closest<HTMLElement>(".md-tree-item");
      if (!item) return;

      const isCollapsed = item.dataset.collapsed === "true";
      if (isCollapsed) {
        delete item.dataset.collapsed;
        item.setAttribute("aria-expanded", "true");
        btn.setAttribute("aria-expanded", "true");
      } else {
        item.dataset.collapsed = "true";
        item.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-expanded", "false");
      }
      syncCollapseAllButton(treeView, collapseAllBtn);
    });

    const toggleRawBtn = document.createElement("button");
    toggleRawBtn.type = "button";
    toggleRawBtn.className = "md-copy-btn";
    toggleRawBtn.textContent = "Raw";
    toggleRawBtn.setAttribute("aria-pressed", "false");
    toggleRawBtn.setAttribute("aria-label", "Show raw tree text");

    let showingRaw = false;
    toggleRawBtn.addEventListener("click", () => {
      showingRaw = !showingRaw;
      treeView.hidden = showingRaw;
      pre.hidden = !showingRaw;
      toggleRawBtn.textContent = showingRaw ? "Tree" : "Raw";
      toggleRawBtn.setAttribute("aria-pressed", String(showingRaw));
      toggleRawBtn.setAttribute(
        "aria-label",
        showingRaw ? "Show rendered file tree" : "Show raw tree text",
      );
      if (collapseAllBtn) {
        collapseAllBtn.hidden = showingRaw;
      }
    });
    actions.appendChild(toggleRawBtn);

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "md-copy-btn";
    copyBtn.textContent = "Copy";
    copyBtn.setAttribute("aria-label", "Copy file tree");

    let resetTimer: number | null = null;
    copyBtn.addEventListener("click", () => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(rawText).then(() => {
          copyBtn.textContent = "Copied";
          copyBtn.dataset.copied = "true";
          if (resetTimer !== null) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(() => {
            copyBtn.textContent = "Copy";
            delete copyBtn.dataset.copied;
            resetTimer = null;
          }, 1500);
        });
      }
    });
    actions.appendChild(copyBtn);

    header.appendChild(actions);

    pre.hidden = true;
    pre.replaceWith(wrapper);
    wrapper.appendChild(header);
    wrapper.appendChild(treeView);
    wrapper.appendChild(pre);
  }
};
