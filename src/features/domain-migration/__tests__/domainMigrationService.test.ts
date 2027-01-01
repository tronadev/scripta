import { beforeEach, describe, expect, it } from "vitest";
import { DOMAIN_MIGRATION } from "../../../core/constants/app";
import {
  DOMAIN_MIGRATION_DISMISSED_KEY,
  DOMAIN_MIGRATION_REMIND_INTERVAL_MS,
  clearDomainMigrationDismissal,
  dismissDomainMigration,
  getDomainMigrationDismissedAt,
  getDomainMigrationStatus,
  isDomainMigrationTargetConfigured,
  isLegacyDomainHost,
  shouldShowDomainMigrationPrompt,
} from "../domainMigrationService";

describe("domainMigrationService", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("matches configured legacy hostnames case-insensitively and ignores localhost/other hosts", () => {
    const legacy = DOMAIN_MIGRATION.LEGACY_HOSTS[0];
    expect(isLegacyDomainHost(legacy)).toBe(true);
    expect(isLegacyDomainHost(`  ${legacy.toUpperCase()}  `)).toBe(true);
    expect(isLegacyDomainHost("localhost")).toBe(false);
    expect(isLegacyDomainHost("127.0.0.1")).toBe(false);
    expect(isLegacyDomainHost("scripta.new-domain.dev")).toBe(false);
    expect(isLegacyDomainHost("")).toBe(false);
  });

  it("uses a 3-day reminder cooldown", () => {
    expect(DOMAIN_MIGRATION.REMIND_AFTER_DAYS).toBe(3);
    expect(DOMAIN_MIGRATION_REMIND_INTERVAL_MS).toBe(3 * 24 * 60 * 60 * 1000);
  });

  it("detects unconfigured TODO placeholder URLs vs valid http(s) URLs", () => {
    expect(isDomainMigrationTargetConfigured("https://TODO-NEW-DOMAIN.example")).toBe(
      false,
    );
    expect(isDomainMigrationTargetConfigured("not-a-url")).toBe(false);
    expect(isDomainMigrationTargetConfigured("javascript:alert(1)")).toBe(false);
    expect(isDomainMigrationTargetConfigured("https://scripta.example.com")).toBe(
      true,
    );
  });

  it("handles dismissal persistence, 3-day expiry, and clearing", () => {
    const legacy = DOMAIN_MIGRATION.LEGACY_HOSTS[0];
    const start = 1_700_000_000_000;

    expect(shouldShowDomainMigrationPrompt(legacy, start)).toBe(true);
    expect(shouldShowDomainMigrationPrompt("localhost", start)).toBe(false);

    dismissDomainMigration(start);
    expect(getDomainMigrationDismissedAt()).toBe(start);

    // Within 3 days -> suppressed
    expect(
      shouldShowDomainMigrationPrompt(
        legacy,
        start + DOMAIN_MIGRATION_REMIND_INTERVAL_MS - 1,
      ),
    ).toBe(false);

    // At exactly 3 days -> shown again
    expect(
      shouldShowDomainMigrationPrompt(
        legacy,
        start + DOMAIN_MIGRATION_REMIND_INTERVAL_MS,
      ),
    ).toBe(true);

    clearDomainMigrationDismissal();
    expect(getDomainMigrationDismissedAt()).toBeNull();
    expect(shouldShowDomainMigrationPrompt(legacy, start)).toBe(true);
  });

  it("ignores corrupt localStorage dismissal values", () => {
    const legacy = DOMAIN_MIGRATION.LEGACY_HOSTS[0];
    window.localStorage.setItem(DOMAIN_MIGRATION_DISMISSED_KEY, "invalid");

    expect(getDomainMigrationDismissedAt()).toBeNull();
    expect(shouldShowDomainMigrationPrompt(legacy)).toBe(true);
  });

  it("returns structured status snapshot", () => {
    const legacy = DOMAIN_MIGRATION.LEGACY_HOSTS[0];
    const now = 1_700_000_000_000;
    dismissDomainMigration(now);

    const status = getDomainMigrationStatus(legacy, now + 1000);
    expect(status.hostname).toBe(legacy);
    expect(status.isLegacyHost).toBe(true);
    expect(status.dismissedAt).toBe(now);
    expect(status.remindAt).toBe(now + DOMAIN_MIGRATION_REMIND_INTERVAL_MS);
    expect(status.shouldShow).toBe(false);
  });
});
