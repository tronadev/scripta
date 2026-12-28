import { describe, it, expect } from "vitest";
import {
  encryptData,
  decryptData,
  isEncryptedPayload,
  encryptWithDeviceKey,
  decryptWithDeviceKey,
  isDeviceEncryptedRecord,
  createVaultKeyConfig,
  unwrapVaultDek,
  changeVaultPassword,
  encryptWithDek,
  decryptWithDek,
  isVaultKeyConfig,
  isVaultEncryptedBlob,
  bufferToBase64,
  base64ToBuffer,
  sha256Hex,
} from "../cryptoUtils";

describe("cryptoUtils", () => {
  it("encrypts and decrypts text with password", async () => {
    const secret = "Top secret workspace payload 🔐";
    const password = "strong-passphrase-123";

    const payload = await encryptData(secret, password);
    expect(isEncryptedPayload(payload)).toBe(true);
    expect(payload.ciphertext).not.toContain(secret);

    const decrypted = await decryptData(payload, password);
    expect(decrypted).toBe(secret);
  });

  it("throws when decrypting with the wrong password", async () => {
    const payload = await encryptData("hello", "correct-password");
    await expect(decryptData(payload, "wrong-password")).rejects.toThrow(
      "Incorrect password or corrupted encrypted data.",
    );
  });

  it("rejects invalid payload structures in type guards", () => {
    expect(isEncryptedPayload(null)).toBe(false);
    expect(isEncryptedPayload({ version: 2 })).toBe(false);
    expect(isDeviceEncryptedRecord(null)).toBe(false);
    expect(isDeviceEncryptedRecord({ __encrypted: false })).toBe(false);
    expect(isVaultKeyConfig(null)).toBe(false);
    expect(isVaultEncryptedBlob({ version: 1 })).toBe(false);
  });

  it("encrypts and decrypts using a device-bound AES-GCM CryptoKey", async () => {
    const key = await window.crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );

    const tokenJson = JSON.stringify({ accessToken: "tok_123" });
    const record = await encryptWithDeviceKey(tokenJson, key);
    expect(isDeviceEncryptedRecord(record)).toBe(true);

    const decrypted = await decryptWithDeviceKey(record, key);
    expect(decrypted).toBe(tokenJson);
  });

  it("supports Vault v2 KEK+DEK lifecycle, recovery key, and instant password change", async () => {
    const { dek, config, recoveryKey } = await createVaultKeyConfig(
      "master-secret-1",
      { includeRecoveryKey: true, iterations: 1000 },
    );

    expect(isVaultKeyConfig(config)).toBe(true);
    expect(dek.extractable).toBe(false);
    expect(recoveryKey).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){5}$/);

    const blob = await encryptWithDek("secret-tabs-json-🚀", dek);
    expect(isVaultEncryptedBlob(blob)).toBe(true);
    expect(await decryptWithDek(blob, dek)).toBe("secret-tabs-json-🚀");

    // Wrong password fails cleanly
    await expect(unwrapVaultDek(config, "wrong-pass")).rejects.toThrow(
      "Incorrect master password.",
    );

    // Unlock with password
    const unlockedByPass = await unwrapVaultDek(config, "master-secret-1");
    expect(unlockedByPass.extractable).toBe(false);
    expect(await decryptWithDek(blob, unlockedByPass)).toBe(
      "secret-tabs-json-🚀",
    );

    // Unlock with Recovery Key (ignores dashes/casing)
    const unlockedByRecovery = await unwrapVaultDek(
      config,
      recoveryKey!.toLowerCase().replaceAll("-", " "),
      "recovery",
    );
    expect(await decryptWithDek(blob, unlockedByRecovery)).toBe(
      "secret-tabs-json-🚀",
    );

    // Change password without re-encrypting the blob
    const { config: updatedConfig, dek: sameDek } = await changeVaultPassword(
      config,
      "master-secret-1",
      "new-master-secret-2",
    );
    await expect(
      unwrapVaultDek(updatedConfig, "master-secret-1"),
    ).rejects.toThrow("Incorrect master password.");
    const unlockedNew = await unwrapVaultDek(
      updatedConfig,
      "new-master-secret-2",
    );
    expect(await decryptWithDek(blob, unlockedNew)).toBe("secret-tabs-json-🚀");
    expect(await decryptWithDek(blob, sameDek)).toBe("secret-tabs-json-🚀");
  });

  it("handles chunked base64 for large buffers and computes deterministic sha256Hex", async () => {
    const large = new Uint8Array(120_000);
    for (let i = 0; i < large.length; i++) {
      large[i] = i % 251;
    }
    const encoded = bufferToBase64(large);
    const decoded = base64ToBuffer(encoded);
    expect(decoded.length).toBe(large.length);
    expect(decoded[119_999]).toBe(large[119_999]);

    const h1 = await sha256Hex("scripta");
    const h2 = await sha256Hex("scripta");
    const h3 = await sha256Hex("scripta!");
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
