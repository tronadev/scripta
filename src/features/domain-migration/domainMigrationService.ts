import { DOMAIN_MIGRATION } from "../../core/constants/app";

export const DOMAIN_MIGRATION_DISMISSED_KEY =
  "scripta-domain-migration-dismissed-at";

export const DOMAIN_MIGRATION_REMIND_INTERVAL_MS =
  DOMAIN_MIGRATION.REMIND_AFTER_DAYS * 24 * 60 * 60 * 1000;

export interface DomainMigrationStatus {
  hostname: string;
  isLegacyHost: boolean;
  targetUrl: string;
  targetDisplayHost: string;
  targetConfigured: boolean;
  dismissedAt: number | null;
  remindAt: number | null;
  shouldShow: boolean;
}

/**
 * Returns true if the given (or current) hostname matches a configured legacy domain.
 * Localhost, preview deployments, and the new domain always return false.
 */
export function isLegacyDomainHost(hostname?: string): boolean {
  const rawHost =
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "");
  const normalized = rawHost.trim().toLowerCase();
  if (!normalized) return false;

  return DOMAIN_MIGRATION.LEGACY_HOSTS.some(
    (legacyHost) => legacyHost.trim().toLowerCase() === normalized,
  );
}

/**
 * Checks whether the migration target URL has been configured (not a TODO placeholder)
 * and uses an http(s) protocol.
 */
export function isDomainMigrationTargetConfigured(
  url: string = DOMAIN_MIGRATION.TARGET_URL,
): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes("TODO-")) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Reads the last dismissal timestamp from localStorage, or null if absent/invalid.
 */
export function getDomainMigrationDismissedAt(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DOMAIN_MIGRATION_DISMISSED_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persists a dismissal timestamp so the prompt waits `REMIND_AFTER_DAYS` before reappearing.
 */
export function dismissDomainMigration(now: number = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DOMAIN_MIGRATION_DISMISSED_KEY,
      String(Math.floor(now)),
    );
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

/**
 * Clears the stored dismissal timestamp.
 */
export function clearDomainMigrationDismissal(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DOMAIN_MIGRATION_DISMISSED_KEY);
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

/**
 * Determines whether the migration dialog should automatically open on startup.
 */
export function shouldShowDomainMigrationPrompt(
  hostname?: string,
  now: number = Date.now(),
): boolean {
  if (!isLegacyDomainHost(hostname)) return false;

  const dismissedAt = getDomainMigrationDismissedAt();
  if (dismissedAt === null) return true;

  return now - dismissedAt >= DOMAIN_MIGRATION_REMIND_INTERVAL_MS;
}

/**
 * Returns a structured diagnostic snapshot of the current migration state.
 */
export function getDomainMigrationStatus(
  hostname?: string,
  now: number = Date.now(),
): DomainMigrationStatus {
  const resolvedHost =
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "");
  const dismissedAt = getDomainMigrationDismissedAt();

  return {
    hostname: resolvedHost,
    isLegacyHost: isLegacyDomainHost(resolvedHost),
    targetUrl: DOMAIN_MIGRATION.TARGET_URL,
    targetDisplayHost: DOMAIN_MIGRATION.TARGET_DISPLAY_HOST,
    targetConfigured: isDomainMigrationTargetConfigured(),
    dismissedAt,
    remindAt:
      dismissedAt !== null
        ? dismissedAt + DOMAIN_MIGRATION_REMIND_INTERVAL_MS
        : null,
    shouldShow: shouldShowDomainMigrationPrompt(resolvedHost, now),
  };
}
