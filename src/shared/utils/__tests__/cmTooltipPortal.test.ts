import { describe, it, expect, beforeEach } from "vitest";
import { getCodeMirrorTooltipPortal } from "../cmTooltipPortal";
import { Z_INDEX } from "../../../core/constants/zIndex";

describe("getCodeMirrorTooltipPortal", () => {
  beforeEach(() => {
    document.getElementById("cm-tooltip-portal")?.remove();
    document.getElementById("cm-tooltip-portal-modal")?.remove();
  });

  it("places main workspace tooltips below floating dialogs and modals", () => {
    const portal = getCodeMirrorTooltipPortal();
    expect(portal.id).toBe("cm-tooltip-portal");
    expect(Number(portal.style.zIndex)).toBe(Z_INDEX.WORKSPACE_TOOLTIP);
    expect(Number(portal.style.zIndex)).toBeGreaterThan(Z_INDEX.MENUBAR);
    expect(Number(portal.style.zIndex)).toBeLessThan(
      Z_INDEX.WORKSPACE_FLOATING,
    );
    expect(Number(portal.style.zIndex)).toBeLessThan(Z_INDEX.MODAL_BASE);
  });

  it("places embedded modal editor tooltips above modals", () => {
    const modalPortal = getCodeMirrorTooltipPortal("modal");
    expect(modalPortal.id).toBe("cm-tooltip-portal-modal");
    expect(Number(modalPortal.style.zIndex)).toBe(Z_INDEX.DROPDOWN_PORTAL);
    expect(Number(modalPortal.style.zIndex)).toBeGreaterThan(
      Z_INDEX.MODAL_SECONDARY,
    );
  });
});
