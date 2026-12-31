import React from "react";
import {
  ChevronDown,
  ExternalLink,
  FilePlus2,
  LayoutTemplate,
  Link2,
  Palette,
  SlidersVertical,
} from "lucide-react";
import { DropdownMenu } from "../../../shared/components/DropdownMenu";
import { CSS_TEMPLATE_PRESETS } from "../services/cssPreviewTemplates";
import type {
  CssCanvasTheme,
  TabAssetRef,
} from "../services/tabGroupAssetResolver";

const CANVAS_THEME_OPTIONS: ReadonlyArray<{
  id: CssCanvasTheme;
  label: string;
}> = [
  { id: "auto", label: "Auto (Follow App)" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "checkerboard", label: "Checkerboard" },
];

interface CssPreviewActionsProps {
  /** Active HTML tab from the same TabGroup, if any. */
  groupedTargetHtml: TabAssetRef | null;
  /** All HTML tabs in the same TabGroup. */
  siblingHtmlTabs: readonly TabAssetRef[];
  /** Currently active built-in template id (or "custom") when standalone. */
  selectedTemplateId: string;
  /** Whether the inline HTML fragment editor pane is visible (standalone mode). */
  showHtmlEditor: boolean;
  /** Canvas theme applied to HTML fragments. */
  canvasTheme: CssCanvasTheme;
  onSelectTargetHtml: (tabId: string) => void;
  onOpenTargetHtml: (tabId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onToggleHtmlEditor: () => void;
  onDetachHtmlToGroup: () => void;
  onSelectCanvasTheme: (theme: CssCanvasTheme) => void;
}

export const CssPreviewActions: React.FC<CssPreviewActionsProps> = ({
  groupedTargetHtml,
  siblingHtmlTabs,
  selectedTemplateId,
  showHtmlEditor,
  canvasTheme,
  onSelectTargetHtml,
  onOpenTargetHtml,
  onSelectTemplate,
  onToggleHtmlEditor,
  onDetachHtmlToGroup,
  onSelectCanvasTheme,
}) => {
  const triggerLabel = groupedTargetHtml
    ? groupedTargetHtml.name
    : selectedTemplateId === "custom"
      ? "Custom HTML"
      : CSS_TEMPLATE_PRESETS.find((t) => t.id === selectedTemplateId)?.name ??
        "Template";

  return (
    <div className="flex items-center gap-1.5 select-none">
      <DropdownMenu
        align="right"
        trigger={
          <button
            type="button"
            className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[0.6875rem] font-medium bg-[var(--bg-surface-elevated)] border border-[var(--border-color)] text-[var(--text-main)] hover:bg-[var(--bg-tab-hover)] hover:text-[var(--text-highlight)] transition-colors cursor-pointer"
          >
            {groupedTargetHtml ? (
              <Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            ) : (
              <LayoutTemplate className="w-3.5 h-3.5 text-[var(--accent)]" />
            )}
            <span className="truncate max-w-[130px]">{triggerLabel}</span>
            <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
          </button>
        }
      >
        {groupedTargetHtml ? (
          <>
            {siblingHtmlTabs.length > 1 && (
              <DropdownMenu.Sub
                label="Target HTML (Group)"
                icon={<Link2 className="w-3.5 h-3.5 text-[var(--accent)]" />}
                alignGutter
              >
                {siblingHtmlTabs.map((ht) => (
                  <DropdownMenu.Item
                    key={ht.id}
                    label={ht.name}
                    checked={groupedTargetHtml.id === ht.id}
                    onSelect={() => onSelectTargetHtml(ht.id)}
                  />
                ))}
              </DropdownMenu.Sub>
            )}
            <DropdownMenu.Item
              label={`Open ${groupedTargetHtml.name}`}
              icon={
                <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              }
              onSelect={() => onOpenTargetHtml(groupedTargetHtml.id)}
            />
            <DropdownMenu.Separator />
          </>
        ) : (
          <>
            <DropdownMenu.Item
              label="HTML Source Pane"
              icon={
                <SlidersVertical className="w-3.5 h-3.5 text-[var(--accent)]" />
              }
              checked={showHtmlEditor}
              closeOnSelect={false}
              onSelect={onToggleHtmlEditor}
            />
            <DropdownMenu.Sub
              label="HTML Templates"
              icon={<LayoutTemplate className="w-3.5 h-3.5" />}
              alignGutter
            >
              {CSS_TEMPLATE_PRESETS.map((tmpl) => (
                <DropdownMenu.Item
                  key={tmpl.id}
                  label={tmpl.name}
                  checked={selectedTemplateId === tmpl.id}
                  closeOnSelect={false}
                  onSelect={() => onSelectTemplate(tmpl.id)}
                />
              ))}
              {selectedTemplateId === "custom" && (
                <DropdownMenu.Item label="Custom HTML" checked disabled />
              )}
            </DropdownMenu.Sub>
            <DropdownMenu.Item
              label="Detach HTML to Group"
              icon={
                <FilePlus2 className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              }
              onSelect={onDetachHtmlToGroup}
            />
            <DropdownMenu.Separator />
          </>
        )}

        <DropdownMenu.Sub
          label="Canvas Background"
          icon={<Palette className="w-3.5 h-3.5" />}
          alignGutter
        >
          {CANVAS_THEME_OPTIONS.map((opt) => (
            <DropdownMenu.Item
              key={opt.id}
              label={opt.label}
              checked={canvasTheme === opt.id}
              closeOnSelect={false}
              onSelect={() => onSelectCanvasTheme(opt.id)}
            />
          ))}
        </DropdownMenu.Sub>
      </DropdownMenu>
    </div>
  );
};
