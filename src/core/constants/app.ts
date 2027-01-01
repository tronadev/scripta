import packageJson from "../../../package.json";

export const APP_NAME = "Scripta";
export const APP_VERSION = packageJson.version;
export const APP_TITLE = `${APP_NAME} v${APP_VERSION}`;
export const APP_REPOSITORY = "https://github.com/tronadev/scripta";
export const APP_HOMEPAGE = "https://scripta.tronadev.com";
export const APP_CHANGELOG_URL = "https://www.tronadev.com/apps/scripta/changelog";

export const LEGAL_LINKS = {
  TERMS: "https://www.tronadev.com/apps/scripta/terms",
  PRIVACY: "https://www.tronadev.com/apps/scripta/policy",
} as const;

export const DONATE_LINKS = {
  BUY_ME_A_COFFEE: "https://buymeacoffee.com/trongajtt",
  GITHUB_SPONSOR: "https://github.com/sponsors/tronadev",
  VIETQR: "https://www.tronadev.com/donate?vietqr=1",
  AUTHOR_DONATE: "https://www.tronadev.com/donate",
} as const;

export const DOMAIN_MIGRATION = {
  /**
   * Legacy hostnames where the domain migration dialog should appear automatically.
   * Keep localhost / preview hosts excluded so local dev stays quiet.
   */
  LEGACY_HOSTS: ["scripta.trongajtt.com"] as readonly string[],
  /* New production URL users should migrate to. */
  TARGET_URL: "https://scripta.tronadev.com",
  /* Short hostname label displayed inside the migration dialog. */
  TARGET_DISPLAY_HOST: "scripta.tronadev.com",
  /* Date displayed in the notice before the old domain redirects automatically. */
  REDIRECT_DATE: "June 30, 2027",
  /* Cooldown period (in days) before reminding again after dismissal. */
  REMIND_AFTER_DAYS: 3,
} as const;

export const CLOUD_STORAGE = {
  // Public Client ID (App key) for Dropbox OAuth 2.0 PKCE
  DROPBOX_APP_KEY: "k2vouwk391dsfug",
  DROPBOX_REDIRECT_URI:
    typeof window !== "undefined"
      ? `${window.location.origin}/`
      : "http://localhost:5173/",
} as const;
