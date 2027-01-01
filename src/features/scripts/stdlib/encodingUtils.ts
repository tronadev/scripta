/**
 * Pure encoding, escaping, and lightweight cipher utilities exposed via `context.utils`.
 */

export function base64Encode(str: string): string {
  const utf8Bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < utf8Bytes.byteLength; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  return btoa(binary);
}

export function base64Decode(base64Str: string): string {
  const binary = atob(base64Str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function urlEncodeDecode(str: string, isDecode = false): string {
  if (isDecode) {
    return decodeURIComponent(str);
  }
  return encodeURIComponent(str);
}

export function htmlEntities(text: string, isDecode = false): string {
  if (!text) return "";
  if (isDecode) {
    return String(text)
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function xorCipher(
  text: string,
  password: string,
  isDecrypt = false,
): string {
  if (!password) throw new Error("Password is required!");
  if (!text) return "";

  if (isDecrypt) {
    const binary = atob(text.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      const keyByte = password.charCodeAt(i % password.length);
      bytes[i] = binary.charCodeAt(i) ^ keyByte;
    }
    return new TextDecoder().decode(bytes);
  }

  const utf8Bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < utf8Bytes.length; i++) {
    const keyByte = password.charCodeAt(i % password.length);
    binary += String.fromCharCode(utf8Bytes[i] ^ keyByte);
  }
  return btoa(binary);
}

function decodeBase64Url(segment: string): string {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const normalized = mod ? padded + "=".repeat(4 - mod) : padded;
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function decodeJwt(token: string): string {
  const parts = String(token ?? "")
    .trim()
    .split(".");
  if (parts.length < 2) {
    throw new Error("Invalid JWT format (expected header.payload.signature).");
  }
  const header: unknown = JSON.parse(decodeBase64Url(parts[0]));
  const payload: unknown = JSON.parse(decodeBase64Url(parts[1]));
  return JSON.stringify({ header, payload }, null, 2);
}

export function toHex(str: string, isDecode = false): string {
  if (!str) return "";
  if (isDecode) {
    const clean = String(str).replace(/\s+/g, "").replace(/^0x/i, "");
    if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
      throw new Error("Invalid hex string.");
    }
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return new TextDecoder().decode(bytes);
  }

  const bytes = new TextEncoder().encode(str);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(" ");
}

export async function hashString(
  str: string,
  algorithm: "SHA-256" | "SHA-1" | "SHA-384" | "SHA-512" = "SHA-256",
): Promise<string> {
  const data = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest(algorithm, data);
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
