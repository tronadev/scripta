import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle, Copy, ExternalLink } from "lucide-react";

const DROPBOX_APP_FOLDER_PATH = "/Apps/Scripta Text Editor/workspaces/";

interface DropboxConfigViewProps {
  isDropboxConnected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export const DropboxConfigView: React.FC<DropboxConfigViewProps> = ({
  isDropboxConnected,
  onConnect,
  onDisconnect,
}) => {
  const [copiedPath, setCopiedPath] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(DROPBOX_APP_FOLDER_PATH);
      setCopiedPath(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPath(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Overview */}
      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold text-[var(--text-highlight)] uppercase tracking-wider">
          Dropbox Connection
        </h3>
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Scripta connects directly to your Dropbox account using client-side
          OAuth 2.0 PKCE. Access tokens remain in your browser
        </p>
      </div>

      {/* Scopes & Folder Information */}
      <div className="p-2.5 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)] space-y-2">
        <span className="text-[0.6875rem] font-semibold text-[var(--text-muted)] uppercase tracking-wider block">
          Sandboxed App Folder & Permissions
        </span>

        <div className="space-y-1.5 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span>Isolated target:</span>
            <code className="inline-flex items-center h-6 text-[var(--text-main)] font-mono text-[0.6875rem] bg-[var(--bg-surface)] px-1.5 rounded border border-[var(--border-subtle)]">
              {DROPBOX_APP_FOLDER_PATH}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyPath()}
              title={copiedPath ? "Copied path" : "Copy folder path"}
              aria-label={copiedPath ? "Copied path" : "Copy folder path"}
              className="inline-flex items-center justify-center w-6 h-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-color)] transition-colors cursor-pointer"
            >
              {copiedPath ? (
                <Check className="w-3 h-3 text-[var(--status-success-text)]" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <span
              title="List files inside the app folder"
              style={{
                backgroundColor: "var(--status-info-bg)",
                borderColor: "var(--status-info-border)",
                color: "var(--status-info-text)",
              }}
              className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded border cursor-help"
            >
              files.metadata.read
            </span>
            <span
              title="Read workspace backups"
              style={{
                backgroundColor: "var(--status-info-bg)",
                borderColor: "var(--status-info-border)",
                color: "var(--status-info-text)",
              }}
              className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded border cursor-help"
            >
              files.content.read
            </span>
            <span
              title="Upload and update workspace backups"
              style={{
                backgroundColor: "var(--status-success-bg)",
                borderColor: "var(--status-success-border)",
                color: "var(--status-success-text)",
              }}
              className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded border cursor-help"
            >
              files.content.write
            </span>
          </div>
        </div>
      </div>

      {/* Connection Action */}
      {isDropboxConnected ? (
        <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-app)] border border-[var(--border-subtle)]">
          <div
            className="text-xs flex items-center gap-2 font-medium"
            style={{ color: "var(--status-success-text)" }}
          >
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Connected to Dropbox</span>
          </div>
          <button
            type="button"
            onClick={onDisconnect}
            style={{
              backgroundColor: "var(--status-danger-bg)",
              borderColor: "var(--status-danger-border)",
              color: "var(--status-danger-text)",
            }}
            className="px-3 py-1.5 hover:brightness-110 text-xs font-medium rounded border transition-all cursor-pointer"
          >
            Disconnect
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onConnect}
          className="w-full py-2.5 bg-[var(--accent-blue)] hover:brightness-110 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <ExternalLink className="w-4 h-4" />
          Authenticate with Dropbox (OAuth PKCE)
        </button>
      )}
    </div>
  );
};
