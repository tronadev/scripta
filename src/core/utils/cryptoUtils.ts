/**
 * Zero-Knowledge Client-Side Encryption Utilities using Web Crypto API.
 * Uses AES-GCM 256-bit encryption with PBKDF2 (HMAC-SHA256) key derivation.
 */

export interface EncryptedPayload {
  version: 1;
  algorithm: "AES-GCM-256";
  salt: string; // Base64
  iv: string; // Base64
  ciphertext: string; // Base64
}

/**
 * Vault v2 two-tier key configuration (KEK + DEK).
 * The user's Master Password (or Recovery Key) derives a KEK via PBKDF2-SHA256
 * to wrap a random 256-bit AES-GCM Data Encryption Key (DEK).
 */
export interface VaultKeyConfig {
  version: 2;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string; // Base64 (16 bytes)
  wrappedDek: string; // Base64 AES-GCM wrapped raw 256-bit DEK
  wrappedDekIv: string; // Base64 (12 bytes)
  recoverySalt?: string;
  recoveryWrappedDek?: string;
  recoveryWrappedDekIv?: string;
}

export interface VaultEncryptedBlob {
  version: 2;
  algorithm: "AES-GCM-256";
  iv: string; // Base64 (12 bytes)
  ciphertext: string; // Base64
}

const PBKDF2_ITERATIONS = 100_000;
export const VAULT_PBKDF2_ITERATIONS = 210_000;
const KEY_LENGTH = 256;
const BASE64_CHUNK_SIZE = 0x8000;

/**
 * Encodes an ArrayBuffer or Uint8Array to a Base64 string using chunking
 * to avoid call-stack limits and O(n^2) concatenation on large payloads.
 */
export function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const chunks: string[] = [];
  for (let i = 0; i < bytes.byteLength; i += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(i, i + BASE64_CHUNK_SIZE);
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(""));
}

/**
 * Decodes a Base64 string to a Uint8Array.
 */
export function base64ToBuffer(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Computes a lowercase hex SHA-256 digest of a UTF-8 string.
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    encoder.encode(input),
  );
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * Derives an AES-GCM CryptoKey from a user password and salt using PBKDF2.
 */
async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS,
  usages: KeyUsage[] = ["encrypt", "decrypt"],
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordKey = await window.crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  );

  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as ArrayBuffer,
      iterations,
      hash: "SHA-256",
    },
    passwordKey,
    { name: "AES-GCM", length: KEY_LENGTH },
    false,
    usages,
  );
}

/**
 * Encrypts a plaintext UTF-8 string with a password using AES-GCM.
 */
export async function encryptData(
  plaintext: string,
  password: string,
): Promise<EncryptedPayload> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);

  // Generate 16 bytes salt and 12 bytes IV
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const key = await deriveKey(password, salt);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as unknown as ArrayBuffer,
    },
    key,
    data,
  );

  return {
    version: 1,
    algorithm: "AES-GCM-256",
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(encryptedBuffer),
  };
}

/**
 * Decrypts an EncryptedPayload with a password, returning the plaintext UTF-8 string.
 * Throws an Error if the password is incorrect or data is corrupted.
 */
export async function decryptData(
  payload: EncryptedPayload,
  password: string,
): Promise<string> {
  if (payload.version !== 1 || payload.algorithm !== "AES-GCM-256") {
    throw new Error("Unsupported encryption format or version.");
  }

  const salt = base64ToBuffer(payload.salt);
  const iv = base64ToBuffer(payload.iv);
  const ciphertext = base64ToBuffer(payload.ciphertext);

  const key = await deriveKey(password, salt);

  try {
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv as unknown as ArrayBuffer,
      },
      key,
      ciphertext as unknown as ArrayBuffer,
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedBuffer);
  } catch {
    throw new Error("Incorrect password or corrupted encrypted data.");
  }
}

/**
 * Helper to test if a string represents an EncryptedPayload JSON.
 */
export function isEncryptedPayload(data: unknown): data is EncryptedPayload {
  if (typeof data !== "object" || data === null) return false;
  const p = data as Record<string, unknown>;
  return (
    p.version === 1 &&
    p.algorithm === "AES-GCM-256" &&
    typeof p.salt === "string" &&
    typeof p.iv === "string" &&
    typeof p.ciphertext === "string"
  );
}

export interface DeviceEncryptedRecord {
  __encrypted: true;
  version: 1;
  iv: string; // Base64
  ciphertext: string; // Base64
}

export function isDeviceEncryptedRecord(data: unknown): data is DeviceEncryptedRecord {
  if (typeof data !== "object" || data === null) return false;
  const p = data as Record<string, unknown>;
  return (
    p.__encrypted === true &&
    p.version === 1 &&
    typeof p.iv === "string" &&
    typeof p.ciphertext === "string"
  );
}

/**
 * Encrypts data directly with a device-bound CryptoKey.
 */
export async function encryptWithDeviceKey(
  plaintext: string,
  key: CryptoKey,
): Promise<DeviceEncryptedRecord> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as unknown as ArrayBuffer,
    },
    key,
    data,
  );

  return {
    __encrypted: true,
    version: 1,
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(encryptedBuffer),
  };
}

/**
 * Decrypts data using a device-bound CryptoKey.
 */
export async function decryptWithDeviceKey(
  record: DeviceEncryptedRecord,
  key: CryptoKey,
): Promise<string> {
  const iv = base64ToBuffer(record.iv);
  const ciphertext = base64ToBuffer(record.ciphertext);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: iv as unknown as ArrayBuffer,
    },
    key,
    ciphertext as unknown as ArrayBuffer,
  );

  const decoder = new TextDecoder();
  return decoder.decode(decryptedBuffer);
}

// ---------------------------------------------------------------------------
// Vault v2 — Two-tier KEK + DEK Encryption for Encrypted Workspaces
// ---------------------------------------------------------------------------

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // No 0/O/1/I ambiguity

export function isVaultKeyConfig(data: unknown): data is VaultKeyConfig {
  if (typeof data !== "object" || data === null) return false;
  const p = data as Record<string, unknown>;
  return (
    p.version === 2 &&
    p.kdf === "PBKDF2-SHA256" &&
    typeof p.iterations === "number" &&
    p.iterations > 0 &&
    typeof p.salt === "string" &&
    typeof p.wrappedDek === "string" &&
    typeof p.wrappedDekIv === "string"
  );
}

export function isVaultEncryptedBlob(data: unknown): data is VaultEncryptedBlob {
  if (typeof data !== "object" || data === null) return false;
  const p = data as Record<string, unknown>;
  return (
    p.version === 2 &&
    p.algorithm === "AES-GCM-256" &&
    typeof p.iv === "string" &&
    typeof p.ciphertext === "string"
  );
}

/**
 * Generates a human-readable 24-character Recovery Key grouped as XXXX-XXXX-XXXX-XXXX-XXXX-XXXX.
 */
export function generateRecoveryKey(): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(24));
  let raw = "";
  for (let i = 0; i < bytes.length; i++) {
    raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return raw.match(/.{1,4}/g)!.join("-");
}

/**
 * Normalizes user-entered Recovery Keys (ignores spaces, dashes, and letter casing).
 */
export function normalizeRecoveryKey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

async function wrapDekWithRawKey(
  rawDekBytes: Uint8Array,
  secret: string,
  iterations: number,
): Promise<{ salt: string; wrappedDek: string; wrappedDekIv: string }> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const kek = await deriveKey(secret, salt, iterations, ["encrypt", "decrypt"]);

  const wrappedBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as ArrayBuffer },
    kek,
    rawDekBytes as unknown as ArrayBuffer,
  );

  return {
    salt: bufferToBase64(salt),
    wrappedDek: bufferToBase64(wrappedBuffer),
    wrappedDekIv: bufferToBase64(iv),
  };
}

/**
 * Imports raw 256-bit DEK bytes as a NON-EXTRACTABLE AES-GCM CryptoKey for RAM keyring storage.
 */
async function importNonExtractableDek(
  rawDekBytes: Uint8Array,
): Promise<CryptoKey> {
  return window.crypto.subtle.importKey(
    "raw",
    rawDekBytes as unknown as ArrayBuffer,
    { name: "AES-GCM", length: KEY_LENGTH },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Generates a fresh 256-bit DEK, wraps it with the Master Password (and optionally a Recovery Key),
 * and returns the non-extractable DEK alongside the serializable VaultKeyConfig.
 */
export const MIN_VAULT_PASSWORD_LENGTH = 8;

export async function createVaultKeyConfig(
  password: string,
  options: { includeRecoveryKey?: boolean; iterations?: number } = {},
): Promise<{ dek: CryptoKey; config: VaultKeyConfig; recoveryKey?: string }> {
  if (!password || password.length < MIN_VAULT_PASSWORD_LENGTH) {
    throw new Error(
      `Master Password must be at least ${MIN_VAULT_PASSWORD_LENGTH} characters long.`,
    );
  }

  const iterations = options.iterations ?? VAULT_PBKDF2_ITERATIONS;
  const rawDekBytes = window.crypto.getRandomValues(new Uint8Array(32));
  const primaryWrap = await wrapDekWithRawKey(rawDekBytes, password, iterations);

  let recoveryKey: string | undefined;
  let recoveryFields: Partial<VaultKeyConfig> = {};

  if (options.includeRecoveryKey !== false) {
    recoveryKey = generateRecoveryKey();
    const recoveryWrap = await wrapDekWithRawKey(
      rawDekBytes,
      normalizeRecoveryKey(recoveryKey),
      iterations,
    );
    recoveryFields = {
      recoverySalt: recoveryWrap.salt,
      recoveryWrappedDek: recoveryWrap.wrappedDek,
      recoveryWrappedDekIv: recoveryWrap.wrappedDekIv,
    };
  }

  const dek = await importNonExtractableDek(rawDekBytes);
  rawDekBytes.fill(0);

  return {
    dek,
    config: {
      version: 2,
      kdf: "PBKDF2-SHA256",
      iterations,
      ...primaryWrap,
      ...recoveryFields,
    },
    recoveryKey,
  };
}

/**
 * Unwraps a VaultKeyConfig into a non-extractable CryptoKey using either the Master Password
 * or the Recovery Key.
 */
export async function unwrapVaultDek(
  config: VaultKeyConfig,
  secret: string,
  mode: "password" | "recovery" = "password",
): Promise<CryptoKey> {
  if (!isVaultKeyConfig(config)) {
    throw new Error("Unsupported or corrupted vault key configuration.");
  }

  const saltB64 = mode === "recovery" ? config.recoverySalt : config.salt;
  const wrappedB64 =
    mode === "recovery" ? config.recoveryWrappedDek : config.wrappedDek;
  const ivB64 =
    mode === "recovery" ? config.recoveryWrappedDekIv : config.wrappedDekIv;

  if (!saltB64 || !wrappedB64 || !ivB64) {
    throw new Error(
      mode === "recovery"
        ? "This encrypted workspace does not have a recovery key configured."
        : "Missing vault key material.",
    );
  }

  const normalizedSecret =
    mode === "recovery" ? normalizeRecoveryKey(secret) : secret;
  const salt = base64ToBuffer(saltB64);
  const iv = base64ToBuffer(ivB64);
  const wrappedBytes = base64ToBuffer(wrappedB64);
  const kek = await deriveKey(normalizedSecret, salt, config.iterations, [
    "encrypt",
    "decrypt",
  ]);

  try {
    const rawDekBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as unknown as ArrayBuffer },
      kek,
      wrappedBytes as unknown as ArrayBuffer,
    );
    const rawDekBytes = new Uint8Array(rawDekBuffer);
    const dek = await importNonExtractableDek(rawDekBytes);
    rawDekBytes.fill(0);
    return dek;
  } catch {
    throw new Error(
      mode === "recovery"
        ? "Invalid recovery key."
        : "Incorrect master password.",
    );
  }
}

/**
 * Re-wraps the existing DEK with a new Master Password without re-encrypting workspace contents.
 * Requires the current password to verify identity and temporarily recover raw DEK bytes.
 */
export async function changeVaultPassword(
  config: VaultKeyConfig,
  currentSecret: string,
  newPassword: string,
  mode: "password" | "recovery" = "password",
): Promise<{ config: VaultKeyConfig; dek: CryptoKey }> {
  if (!newPassword || newPassword.length < MIN_VAULT_PASSWORD_LENGTH) {
    throw new Error(
      `New Master Password must be at least ${MIN_VAULT_PASSWORD_LENGTH} characters long.`,
    );
  }

  const saltB64 = mode === "recovery" ? config.recoverySalt : config.salt;
  const wrappedB64 =
    mode === "recovery" ? config.recoveryWrappedDek : config.wrappedDek;
  const ivB64 =
    mode === "recovery" ? config.recoveryWrappedDekIv : config.wrappedDekIv;

  if (!saltB64 || !wrappedB64 || !ivB64) {
    throw new Error("Missing vault key material.");
  }

  const normalizedSecret =
    mode === "recovery" ? normalizeRecoveryKey(currentSecret) : currentSecret;
  const kek = await deriveKey(
    normalizedSecret,
    base64ToBuffer(saltB64),
    config.iterations,
    ["encrypt", "decrypt"],
  );

  let rawDekBuffer: ArrayBuffer;
  try {
    rawDekBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBuffer(ivB64) as unknown as ArrayBuffer },
      kek,
      base64ToBuffer(wrappedB64) as unknown as ArrayBuffer,
    );
  } catch {
    throw new Error(
      mode === "recovery"
        ? "Invalid recovery key."
        : "Current master password is incorrect.",
    );
  }

  const rawDekBytes = new Uint8Array(rawDekBuffer);
  const nextWrap = await wrapDekWithRawKey(
    rawDekBytes,
    newPassword,
    config.iterations,
  );
  const dek = await importNonExtractableDek(rawDekBytes);
  rawDekBytes.fill(0);

  return {
    dek,
    config: {
      ...config,
      ...nextWrap,
    },
  };
}

/**
 * Encrypts a UTF-8 plaintext string using a non-extractable AES-GCM DEK (fresh random IV every call).
 */
export async function encryptWithDek(
  plaintext: string,
  dek: CryptoKey,
): Promise<VaultEncryptedBlob> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as ArrayBuffer },
    dek,
    data,
  );

  return {
    version: 2,
    algorithm: "AES-GCM-256",
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(encryptedBuffer),
  };
}

/**
 * Decrypts a VaultEncryptedBlob using a non-extractable AES-GCM DEK.
 */
export async function decryptWithDek(
  blob: VaultEncryptedBlob,
  dek: CryptoKey,
): Promise<string> {
  if (!isVaultEncryptedBlob(blob)) {
    throw new Error("Unsupported or corrupted encrypted vault blob.");
  }

  try {
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBuffer(blob.iv) as unknown as ArrayBuffer },
      dek,
      base64ToBuffer(blob.ciphertext) as unknown as ArrayBuffer,
    );
    return new TextDecoder().decode(decryptedBuffer);
  } catch {
    throw new Error("Failed to decrypt workspace data. Key mismatch or corrupted data.");
  }
}
