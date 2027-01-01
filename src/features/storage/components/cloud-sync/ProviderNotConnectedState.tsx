import React from "react";
import { Cloud } from "lucide-react";
import type { CloudProviderDescriptor } from "../../types/storage.types";
import { EmptyState } from "../../../../shared/components/EmptyState";

interface ProviderNotConnectedStateProps {
  provider: CloudProviderDescriptor;
  onOpenSettings: () => void;
  onStartOAuth?: () => void;
}

export const ProviderNotConnectedState: React.FC<
  ProviderNotConnectedStateProps
> = ({ provider, onOpenSettings, onStartOAuth }) => {
  return (
    <EmptyState
      icon={<Cloud className="w-10 h-10 stroke-[1.25]" />}
      title={`${provider.name} is not connected`}
      description={provider.shortDescription}
      actions={
        provider.capabilities.supportsOAuthCallback && onStartOAuth ? (
          <button
            type="button"
            onClick={onStartOAuth}
            className="px-4 py-1.5 bg-[var(--accent-blue)] hover:brightness-110 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-all cursor-pointer"
          >
            Connect {provider.name}
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-4 py-1.5 bg-[var(--accent)] hover:opacity-90 text-[var(--text-on-accent)] rounded text-xs font-semibold transition-opacity cursor-pointer"
          >
            Configure {provider.name} Credentials
          </button>
        )
      }
    />
  );
};
