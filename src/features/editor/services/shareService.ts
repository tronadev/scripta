import { APP_HOMEPAGE, APP_TITLE } from "../../../core/constants/app";

export interface ShareResult {
  success: boolean;
  action:
    | "shared-file"
    | "shared-text"
    | "shared-app"
    | "copied-content"
    | "copied-link"
    | "cancelled"
    | "failed";
  message: string;
}

/**
 * Check whether the browser exposes the native Web Share API.
 */
export const supportsNativeShare = (): boolean =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";

/**
 * Resolve a publicly shareable app URL.
 * Falls back to APP_HOMEPAGE when running on localhost, loopback, or private LAN hosts.
 */
export const getShareableAppUrl = (): string => {
  if (typeof window === "undefined") return APP_HOMEPAGE;
  const { protocol, hostname, origin } = window.location;
  if (protocol !== "https:" && protocol !== "http:") return APP_HOMEPAGE;
  const isLocalHost =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]" ||
    hostname.endsWith(".local") ||
    /^10\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);
  return isLocalHost ? APP_HOMEPAGE : origin;
};

const writeClipboardText = async (text: string): Promise<void> => {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.writeText !== "function"
  ) {
    throw new Error("Clipboard API unavailable");
  }
  await navigator.clipboard.writeText(text);
};

/**
 * Share the document file via Web Share API with files payload,
 * falling back to text sharing or clipboard copying.
 */
export const shareDocument = async (
  fileName: string,
  content: string,
): Promise<ShareResult> => {
  if (!content) {
    return {
      success: false,
      action: "failed",
      message: "Document is empty",
    };
  }

  const safeName = fileName || "document.txt";

  try {
    const file = new File([content], safeName, {
      type: "text/plain",
    });

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      typeof navigator.share === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        files: [file],
        title: safeName,
      });
      return {
        success: true,
        action: "shared-file",
        message: "Shared file successfully",
      };
    }

    if (supportsNativeShare()) {
      await navigator.share({
        title: safeName,
        text: content,
      });
      return {
        success: true,
        action: "shared-text",
        message: "Shared content successfully",
      };
    }

    await writeClipboardText(content);
    return {
      success: true,
      action: "copied-content",
      message: "File content copied to clipboard",
    };
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      return {
        success: false,
        action: "cancelled",
        message: "Sharing cancelled",
      };
    }

    try {
      await writeClipboardText(content);
      return {
        success: true,
        action: "copied-content",
        message: "File content copied to clipboard",
      };
    } catch {
      return {
        success: false,
        action: "failed",
        message: "Could not share or copy file",
      };
    }
  }
};

/**
 * Directly copy document text content to clipboard.
 */
export const copyDocumentContent = async (
  content: string,
): Promise<ShareResult> => {
  if (!content) {
    return {
      success: false,
      action: "failed",
      message: "Document is empty",
    };
  }

  try {
    await writeClipboardText(content);
    return {
      success: true,
      action: "copied-content",
      message: "Document content copied to clipboard",
    };
  } catch {
    return {
      success: false,
      action: "failed",
      message: "Failed to copy to clipboard",
    };
  }
};

/**
 * Share Scripta Web App link with description or fallback to copy URL.
 */
export const shareApp = async (): Promise<ShareResult> => {
  const url = getShareableAppUrl();
  const title = APP_TITLE;
  const text = "Scripta - Modern, lightning-fast text & code editor for the web";

  try {
    if (supportsNativeShare()) {
      await navigator.share({
        title,
        text,
        url,
      });
      return {
        success: true,
        action: "shared-app",
        message: "Shared app successfully",
      };
    }

    await writeClipboardText(url);
    return {
      success: true,
      action: "copied-link",
      message: "App link copied to clipboard",
    };
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      return {
        success: false,
        action: "cancelled",
        message: "Sharing cancelled",
      };
    }

    try {
      await writeClipboardText(url);
      return {
        success: true,
        action: "copied-link",
        message: "App link copied to clipboard",
      };
    } catch {
      return {
        success: false,
        action: "failed",
        message: "Could not share or copy app link",
      };
    }
  }
};

/**
 * Directly copy shareable app URL to clipboard.
 */
export const copyAppLink = async (): Promise<ShareResult> => {
  try {
    await writeClipboardText(getShareableAppUrl());
    return {
      success: true,
      action: "copied-link",
      message: "App link copied to clipboard",
    };
  } catch {
    return {
      success: false,
      action: "failed",
      message: "Failed to copy app link",
    };
  }
};
