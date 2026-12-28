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
