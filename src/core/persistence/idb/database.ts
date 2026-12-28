import { openDB, type IDBPDatabase } from "idb";

export const DB_NAME = "TextEditorDB";
export const DB_VERSION = 9;

export const STORES = {
  SESSION: "tabs_session",
  SETTINGS: "settings",
  SCRIPT_FUNCTIONS: "script_functions",
  SCRIPTS: "scripts",
  SCRIPT_FOLDERS: "script_folders",
  WORKSPACES: "workspaces",
  RECENT_FILES: "recent_files",
  CLOUD_AUTH: "cloud_auth",
  DEVICE_KEYS: "device_keys",
  FOLDER_HANDLES: "folder-handles",
  LOCAL_SNAPSHOTS: "local_snapshots",
} as const;

const DEVICE_AUTH_KEY_ID = "auth_storage_key";

let dbPromise: Promise<IDBPDatabase> | null = null;
let cachedDeviceKey: CryptoKey | null = null;

export function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORES.SESSION)) {
          db.createObjectStore(STORES.SESSION);
        }
        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS);
        }
        if (!db.objectStoreNames.contains(STORES.SCRIPT_FUNCTIONS)) {
          db.createObjectStore(STORES.SCRIPT_FUNCTIONS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORES.SCRIPTS)) {
          db.createObjectStore(STORES.SCRIPTS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORES.SCRIPT_FOLDERS)) {
          db.createObjectStore(STORES.SCRIPT_FOLDERS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORES.WORKSPACES)) {
          db.createObjectStore(STORES.WORKSPACES, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORES.RECENT_FILES)) {
          db.createObjectStore(STORES.RECENT_FILES);
        }
        if (!db.objectStoreNames.contains(STORES.CLOUD_AUTH)) {
          db.createObjectStore(STORES.CLOUD_AUTH);
        }
        if (!db.objectStoreNames.contains(STORES.DEVICE_KEYS)) {
          db.createObjectStore(STORES.DEVICE_KEYS);
        }
        if (!db.objectStoreNames.contains(STORES.FOLDER_HANDLES)) {
          db.createObjectStore(STORES.FOLDER_HANDLES);
        }
        if (!db.objectStoreNames.contains(STORES.LOCAL_SNAPSHOTS)) {
          const snapshotStore = db.createObjectStore(STORES.LOCAL_SNAPSHOTS, {
            keyPath: "id",
          });
          snapshotStore.createIndex("byWorkspaceId", "workspaceId", {
            unique: false,
          });
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Retrieves or generates an internal, non-extractable AES-GCM 256-bit CryptoKey.
 */
export async function getOrCreateDeviceKey(): Promise<CryptoKey | null> {
  if (cachedDeviceKey) return cachedDeviceKey;
  try {
    const db = await getDB();
    const existing = await db.get(STORES.DEVICE_KEYS, DEVICE_AUTH_KEY_ID);
    if (existing instanceof CryptoKey) {
      cachedDeviceKey = existing;
      return existing;
    }

    const newKey = await window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );

    await db.put(STORES.DEVICE_KEYS, newKey, DEVICE_AUTH_KEY_ID);
    cachedDeviceKey = newKey;
    return newKey;
  } catch (error) {
    console.warn(
      "Web Crypto device key generation unavailable, fallback to standard store",
      error,
    );
    return null;
  }
}

/**
 * Closes any open database handle and clears module caches.
 * Intended strictly for isolated test environments (e.g., fake-indexeddb).
 */
export async function resetDatabaseCacheForTests(): Promise<void> {
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch {
      // Ignore close errors during test teardown
    }
  }
  dbPromise = null;
  cachedDeviceKey = null;
}
