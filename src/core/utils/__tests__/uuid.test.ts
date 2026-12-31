import { describe, it, expect, afterEach } from "vitest";
import { generateUUID } from "../uuid";

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(
  globalThis,
  "crypto",
);

afterEach(() => {
  if (originalCryptoDescriptor) {
    Object.defineProperty(globalThis, "crypto", originalCryptoDescriptor);
  }
});

describe("generateUUID", () => {
  it("generates valid RFC 4122 v4 UUIDs using native randomUUID when available", () => {
    const id = generateUUID();
    expect(id).toMatch(UUID_V4_REGEX);
    expect(generateUUID()).not.toBe(id);
  });

  it("falls back to crypto.getRandomValues on non-secure HTTP origins without randomUUID", () => {
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: {
        getRandomValues: (arr: Uint8Array) => {
          for (let i = 0; i < arr.length; i++) arr[i] = (i * 17 + 5) & 0xff;
          return arr;
        },
      },
    });

    const id = generateUUID();
    expect(id).toMatch(UUID_V4_REGEX);
  });

  it("falls back cleanly when global crypto is completely unavailable", () => {
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: undefined,
    });

    const id = generateUUID();
    expect(id).toMatch(UUID_V4_REGEX);
  });
});
