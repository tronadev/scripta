import type { CloudProviderDescriptor } from "../types/storage.types";

/**
 * Pluggable registry for cloud storage providers (OCP).
 * Adding a new provider (Google Drive, WebDAV, S3, etc.) only requires
 * registering its CloudProviderDescriptor without modifying stores or UI switches.
 */
export class CloudProviderRegistry {
  private readonly providers = new Map<string, CloudProviderDescriptor>();

  register(descriptor: CloudProviderDescriptor): void {
    this.providers.set(descriptor.id, descriptor);
  }

  get(id: string): CloudProviderDescriptor | undefined {
    return this.providers.get(id);
  }

  getAll(): CloudProviderDescriptor[] {
    return Array.from(this.providers.values());
  }

  has(id: string): boolean {
    return this.providers.has(id);
  }

  findOAuthCallbackHandler(
    params: URLSearchParams,
  ): CloudProviderDescriptor | undefined {
    for (const provider of this.providers.values()) {
      if (
        provider.capabilities.supportsOAuthCallback &&
        provider.handleOAuthCallback &&
        provider.canHandleOAuthCallback?.(params)
      ) {
        return provider;
      }
    }
    return undefined;
  }

  clear(): void {
    this.providers.clear();
  }
}

export const cloudProviderRegistry = new CloudProviderRegistry();
