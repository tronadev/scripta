import { useUiStore } from "../../app/store/uiStore";
import type { BeforeInstallPromptEvent } from "../../features/settings/services/pwaInstallService";
import { clearDomainMigrationDismissal } from "../../features/domain-migration/domainMigrationService";

type MockInstallOutcome = "accepted" | "dismissed" | "unavailable";

/**
 * Developer console bridge interface.
 * Exposes safe debugging & testing commands on `window.__SCRIPTA__` in development mode.
 *
 * Implements pure adapter interception / browser event simulation
 * so production services (e.g. `updateService.ts`, `pwaInstallService.ts`)
 * contain zero mock code or state.
 */
export interface ScriptaDevBridge {
  updates: {
    /**
     * Simulate a new application update availability.
     * @param version Target version string (default: "1.2.0")
     * @param buildTime Timestamp of build (default: now)
     */
    mock: (version?: string, buildTime?: number) => void;
    /**
     * Reset mock version and check against server version.json again.
     */
    reset: () => void;
    /**
     * Force open update modal.
     */
    openModal: () => void;
  };
  pwa: {
    /**
     * Simulate browser `beforeinstallprompt` availability and open the install modal.
     * @param outcome Simulated result when clicking Install Now (default: "dismissed")
     */
    mock: (outcome?: MockInstallOutcome) => void;
    /**
     * Clear mocked install prompt and return to manual installation instructions.
     */
    reset: () => void;
    /**
     * Force open install app modal.
     */
    openModal: () => void;
  };
  domainMigration: {
    /**
     * Simulate a legacy domain visit: show the MenuBar/Drawer button and open the modal.
     */
    mock: () => void;
    /**
     * Clear the dismissal cooldown and hide the mocked button.
     */
    reset: () => void;
  };
}

declare global {
  interface Window {
    __SCRIPTA__?: ScriptaDevBridge;
    // Backward-compatible shortcut aliases
    __triggerAppUpdate?: (version?: string, buildTime?: number) => void;
    __resetAppUpdate?: () => void;
    __triggerInstallPrompt?: (outcome?: MockInstallOutcome) => void;
    __resetInstallPrompt?: () => void;
  }
}

/**
 * Initializes developer debugging tools on `window.__SCRIPTA__`.
 * Only active in Vite development mode (`import.meta.env.DEV`).
 */
export function initDevConsoleBridge(): void {
  if (!import.meta.env.DEV || typeof window === "undefined") {
    return;
  }

  // Intercept fetch for `/version.json` in dev mode without touching updateService
  let devMockVersion: { version: string; buildTime: number } | null = null;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;

    if (devMockVersion && urlStr.includes("/version.json")) {
      return new Response(JSON.stringify(devMockVersion), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return originalFetch(input, init);
  };

  const devBridge: ScriptaDevBridge = {
    updates: {
      mock: (version = "1.2.0", buildTime = Date.now()) => {
        devMockVersion = { version, buildTime };
        useUiStore.getState().triggerAppUpdateRefresh();
        useUiStore.getState().openModal("appUpdate");
        console.info(
          `%c[Scripta Dev]%c Mocked update to v${version}. Please open app update modal to see the mock update.`,
          "color: #10b981; font-weight: bold",
          "color: inherit",
        );
      },
      reset: () => {
        devMockVersion = null;
        useUiStore.getState().triggerAppUpdateRefresh();
        useUiStore.getState().openModal("appUpdate");
        console.info(
          `%c[Scripta Dev]%c Reset mock update to server version.`,
          "color: #10b981; font-weight: bold",
          "color: inherit",
        );
      },
      openModal: () => {
        useUiStore.getState().openModal("appUpdate");
      },
    },
    pwa: {
      mock: (outcome: MockInstallOutcome = "dismissed") => {
        const mockEvent = Object.assign(
          new Event("beforeinstallprompt", { cancelable: true }),
          {
            platforms: ["web"],
            userChoice: Promise.resolve({
              outcome: outcome === "accepted" ? "accepted" : "dismissed",
              platform: "web",
            } as const),
            prompt: async () => {
              if (outcome === "unavailable") {
                throw new Error("Mocked unavailable install prompt");
              }
              console.info(
                `%c[Scripta Dev]%c Mock PWA prompt() resolved with "${outcome}".`,
                "color: #10b981; font-weight: bold",
                "color: inherit",
              );
            },
          },
        ) as BeforeInstallPromptEvent;

        // Set global fallback for lazy-loaded pwaInstallService initialization
        window.__deferredPwaPrompt = mockEvent;
        // Notify listener if pwaInstallService is already loaded
        window.dispatchEvent(mockEvent);
        useUiStore.getState().openModal("installApp");

        console.info(
          `%c[Scripta Dev]%c Mocked PWA install prompt (outcome: "${outcome}").`,
          "color: #10b981; font-weight: bold",
          "color: inherit",
        );
      },
      reset: () => {
        window.__deferredPwaPrompt = null;
        window.dispatchEvent(new Event("appinstalled"));
        useUiStore.getState().openModal("installApp");
        console.info(
          `%c[Scripta Dev]%c Reset mock PWA install prompt.`,
          "color: #10b981; font-weight: bold",
          "color: inherit",
        );
      },
      openModal: () => {
        useUiStore.getState().openModal("installApp");
      },
    },
    domainMigration: {
      mock: () => {
        window.__mockLegacyDomainHost = true;
        window.dispatchEvent(new Event("scripta:domain-migration-change"));
        useUiStore.getState().openModal("domainMigration");
        console.info(
          `%c[Scripta Dev]%c Mocked legacy domain (button shown & modal opened).`,
          "color: #10b981; font-weight: bold",
          "color: inherit",
        );
      },
      reset: () => {
        window.__mockLegacyDomainHost = false;
        window.dispatchEvent(new Event("scripta:domain-migration-change"));
        clearDomainMigrationDismissal();
        console.info(
          `%c[Scripta Dev]%c Reset Domain Migration mock & cooldown.`,
          "color: #10b981; font-weight: bold",
          "color: inherit",
        );
      },
    },
  };

  window.__SCRIPTA__ = devBridge;

  // Convenient root aliases for quick console typing
  window.__triggerAppUpdate = devBridge.updates.mock;
  window.__resetAppUpdate = devBridge.updates.reset;
  window.__triggerInstallPrompt = devBridge.pwa.mock;
  window.__resetInstallPrompt = devBridge.pwa.reset;

  console.info(
    `%c[Scripta Dev Tools]%c Initialized. Available commands:
- window.__SCRIPTA__.updates.mock('1.2.0')       (or __triggerAppUpdate('1.2.0'))
- window.__SCRIPTA__.updates.reset()              (or __resetAppUpdate())
- window.__SCRIPTA__.pwa.mock('dismissed')        (or __triggerInstallPrompt('accepted' | 'dismissed' | 'unavailable'))
- window.__SCRIPTA__.pwa.reset()                  (or __resetInstallPrompt())
- window.__SCRIPTA__.domainMigration.mock()
- window.__SCRIPTA__.domainMigration.reset()`,
    "color: #10b981; font-weight: bold",
    "color: #64748b",
  );
}
