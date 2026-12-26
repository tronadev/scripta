import { describe, it, expect, beforeEach } from "vitest";
import { useUiStore } from "../uiStore";

describe("useUiStore", () => {
  beforeEach(() => {
    useUiStore.setState({
      openModals: {},
      preferencesCategory: "general",
      runningScript: null,
      appUpdateRefreshToken: 0,
    });
  });

  it("opens, toggles, and closes modals with preferences category", () => {
    useUiStore.getState().openModal("preferences", { category: "performance" });
    expect(useUiStore.getState().openModals.preferences).toBe(true);
    expect(useUiStore.getState().preferencesCategory).toBe("performance");

    useUiStore.getState().closeModal("preferences");
    expect(useUiStore.getState().openModals.preferences).toBe(false);

    useUiStore.getState().toggleModal("goTo");
    expect(useUiStore.getState().openModals.goTo).toBe(true);
    useUiStore.getState().toggleModal("goTo");
    expect(useUiStore.getState().openModals.goTo).toBe(false);
  });

  it("increments appUpdateRefreshToken on triggerAppUpdateRefresh", () => {
    expect(useUiStore.getState().appUpdateRefreshToken).toBe(0);
    useUiStore.getState().triggerAppUpdateRefresh();
    useUiStore.getState().triggerAppUpdateRefresh();
    expect(useUiStore.getState().appUpdateRefreshToken).toBe(2);
  });
});
