import { useCloudStorageStore } from "../store/cloudStorageStore";
import { autoSyncScheduler } from "../engine/autoSyncScheduler";

/**
 * Deferred startup bootstrap for cloud provider status, OAuth callbacks,
 * and periodic background auto-sync. Loaded dynamically after the initial
 * workspace shell renders so storage adapters stay out of the critical bundle.
 */
export async function bootstrapCloudSync(): Promise<() => void> {
  await useCloudStorageStore.getState().initCloudStatus();
  autoSyncScheduler.start();
  return () => {
    autoSyncScheduler.dispose();
  };
}
