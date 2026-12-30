import { Z_INDEX } from "../../core/constants/zIndex";

export type CodeMirrorTooltipLayer = "workspace" | "modal";

const PORTAL_CONFIG: Record<
  CodeMirrorTooltipLayer,
  { id: string; zIndex: number }
> = {
  workspace: {
    id: "cm-tooltip-portal",
    zIndex: Z_INDEX.WORKSPACE_TOOLTIP,
  },
  modal: {
    id: "cm-tooltip-portal-modal",
    zIndex: Z_INDEX.DROPDOWN_PORTAL,
  },
};

/**
 * Returns a zero-size fixed portal element appended to `document.body` for
 * CodeMirror 6 `tooltips({ parent })`.
 *
 * - `"workspace"` (default): sits above toolbars/menubar but strictly below
 *   floating dialogs/overlays (`Find & Replace`, drag overlay) and modals
 *   (`ShortcutMapper`, `Preferences`, `ScriptManager`, dialogs).
 * - `"modal"`: sits at the top overlay layer for embedded editors rendered
 *   inside modals (e.g. Script Manager).
 */
export function getCodeMirrorTooltipPortal(
  layer: CodeMirrorTooltipLayer = "workspace",
): HTMLElement {
  const { id, zIndex } = PORTAL_CONFIG[layer];
  let portal = document.getElementById(id);
  if (!portal) {
    portal = document.createElement("div");
    portal.id = id;
    portal.dataset.cmTooltipPortal = layer;
    portal.style.zIndex = String(zIndex);
    document.body.appendChild(portal);
  }
  return portal;
}
