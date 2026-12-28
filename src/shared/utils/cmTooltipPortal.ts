import { Z_INDEX } from "../../core/constants/zIndex";

const PORTAL_ID = "cm-tooltip-portal";

/**
 * Returns a zero-size fixed portal element appended to `document.body` for
 * CodeMirror 6 `tooltips({ parent })`.
 *
 * Passing `document.body` directly causes CodeMirror's wrapper div to inherit
 * theme rules (`height: 100%`, `background: #282c34`), creating a full-viewport
 * block below `#root` that leaks scroll and can obscure the app.
 */
export function getCodeMirrorTooltipPortal(): HTMLElement {
  let portal = document.getElementById(PORTAL_ID);
  if (!portal) {
    portal = document.createElement("div");
    portal.id = PORTAL_ID;
    portal.style.zIndex = String(Z_INDEX.DROPDOWN_PORTAL);
    document.body.appendChild(portal);
  }
  return portal;
}
