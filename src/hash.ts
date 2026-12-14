export function encodeCode(code: string): string {
  const bytes = new TextEncoder().encode(code);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeCode(encoded: string): string | null {
  try {
    const b64 = encoded.replaceAll("-", "+").replaceAll("_", "/");
    const bin = atob(b64);
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

export function toHash(code: string, name: string): string {
  const named = name ? `&name=${encodeURIComponent(name)}` : "";
  return `#code=${encodeCode(code)}${named}`;
}

export function nameFromHash(hash: string): string {
  return new URLSearchParams(hash.slice(1)).get("name") ?? "";
}

export function codeFromHash(hash: string): string | null {
  const m = hash.match(/code=([A-Za-z0-9_-]+)/);
  return m ? decodeCode(m[1]!) : null;
}
