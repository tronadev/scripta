import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  DOMAIN_MIGRATION_CHANGE_EVENT,
  DomainMigrationButton,
} from "../DomainMigrationButton";
import { useUiStore } from "../../store/uiStore";

const mocks = vi.hoisted(() => ({
  isLegacyHost: false,
}));

vi.mock(
  "../../../features/domain-migration/domainMigrationService",
  () => ({
    isLegacyDomainHost: () => mocks.isLegacyHost,
  }),
);

describe("DomainMigrationButton", () => {
  beforeEach(() => {
    mocks.isLegacyHost = false;
    delete window.__mockLegacyDomainHost;
    useUiStore.setState({ openModals: {} });
  });

  it("renders nothing when not on a legacy domain", () => {
    const { container } = render(<DomainMigrationButton />);
    expect(container.firstChild).toBeNull();
  });

  it("renders menubar button on legacy host and opens domainMigration modal", () => {
    mocks.isLegacyHost = true;
    const onAfterClick = vi.fn();

    render(<DomainMigrationButton onAfterClick={onAfterClick} />);

    const btn = screen.getByRole("button", { name: /New Domain/i });
    fireEvent.click(btn);

    expect(onAfterClick).toHaveBeenCalledTimes(1);
    expect(useUiStore.getState().openModals.domainMigration).toBe(true);
  });

  it("renders drawer variant with full label", () => {
    mocks.isLegacyHost = true;
    const onAfterClick = vi.fn();

    render(
      <DomainMigrationButton variant="drawer" onAfterClick={onAfterClick} />,
    );

    const btn = screen.getByRole("button", { name: /Moved to New Domain/i });
    fireEvent.click(btn);

    expect(onAfterClick).toHaveBeenCalledTimes(1);
    expect(useUiStore.getState().openModals.domainMigration).toBe(true);
  });

  it("toggles visibility dynamically via dev override event", () => {
    const { container } = render(<DomainMigrationButton />);
    expect(container.firstChild).toBeNull();

    act(() => {
      window.__mockLegacyDomainHost = true;
      window.dispatchEvent(new Event(DOMAIN_MIGRATION_CHANGE_EVENT));
    });

    expect(screen.getByRole("button", { name: /New Domain/i })).toBeTruthy();

    act(() => {
      window.__mockLegacyDomainHost = false;
      window.dispatchEvent(new Event(DOMAIN_MIGRATION_CHANGE_EVENT));
    });

    expect(container.firstChild).toBeNull();
  });
});
