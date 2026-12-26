import {
  decryptWithDeviceKey,
  encryptWithDeviceKey,
  isDeviceEncryptedRecord,
} from "../../utils/cryptoUtils";
import type { ICloudAuthRepository } from "../types";
import { getDB, getOrCreateDeviceKey, STORES } from "./database";

export const idbCloudAuthRepository: ICloudAuthRepository = {
  async load<T>(key: string): Promise<T | null> {
    try {
      const db = await getDB();
      const rawResult = await db.get(STORES.CLOUD_AUTH, key);
      if (!rawResult) return null;

      if (isDeviceEncryptedRecord(rawResult)) {
        const deviceKey = await getOrCreateDeviceKey();
        if (!deviceKey) {
          throw new Error("Unable to retrieve device decryption key.");
        }
        const decryptedJson = await decryptWithDeviceKey(rawResult, deviceKey);
        return JSON.parse(decryptedJson) as T;
      }

      // Fallback: record was saved unencrypted when Web Crypto was unavailable
      return rawResult as T;
    } catch (error) {
      console.warn(
        `Failed to load or decrypt cloud auth for "${key}" from IndexedDB`,
        error,
      );
      return null;
    }
  },

  async save<T>(key: string, data: T) {
    try {
      const db = await getDB();
      const deviceKey = await getOrCreateDeviceKey();

      if (deviceKey) {
        const serialized = JSON.stringify(data);
        const encryptedRecord = await encryptWithDeviceKey(
          serialized,
          deviceKey,
        );
        await db.put(STORES.CLOUD_AUTH, encryptedRecord, key);
      } else {
        await db.put(STORES.CLOUD_AUTH, data, key);
      }
    } catch (error) {
      console.warn(
        `Failed to encrypt and save cloud auth for "${key}" to IndexedDB`,
        error,
      );
    }
  },

  async delete(key: string) {
    try {
      const db = await getDB();
      await db.delete(STORES.CLOUD_AUTH, key);
    } catch (error) {
      console.warn(
        `Failed to delete cloud auth for "${key}" from IndexedDB`,
        error,
      );
    }
  },
};
