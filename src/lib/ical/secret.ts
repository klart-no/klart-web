import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Encrypts a supplier's private calendar link before it is stored. The key
// lives only in the server's environment, so a copy of the database holds
// ciphertext and nothing else. Keys form a ring so one can be replaced
// without a big-bang re-encryption: new values use the first key, old values
// still open with the key id they carry, and a sweep can move them over.
//
//   CALENDAR_ENCRYPTION_KEYS="k2:<base64 32 bytes>,k1:<base64 32 bytes>"
//
// The text sealed is bound to the row it belongs to (`context`), so a value
// copied onto another supplier's row will not open.

export type Keyring = { id: string; key: Buffer }[];

export class SecretError extends Error {
  code: "keys" | "format" | "key" | "tamper";
  constructor(code: SecretError["code"]) {
    super(code);
    this.name = "SecretError";
    this.code = code;
  }
}

const version = "v1";

export function parseKeyring(text: string | undefined): Keyring {
  const ring: Keyring = [];
  for (const entry of (text ?? "").split(",")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const at = trimmed.indexOf(":");
    const id = trimmed.slice(0, at);
    const key = Buffer.from(trimmed.slice(at + 1), "base64");
    if (at < 1 || !/^[a-z0-9]{1,16}$/.test(id) || key.length !== 32) {
      throw new SecretError("keys");
    }
    if (ring.some((k) => k.id === id)) throw new SecretError("keys");
    ring.push({ id, key });
  }
  if (ring.length === 0) throw new SecretError("keys");
  return ring;
}

export function loadKeyring(): Keyring {
  return parseKeyring(process.env.CALENDAR_ENCRYPTION_KEYS);
}

const b64 = (b: Buffer) => b.toString("base64url");

export function seal(plain: string, context: string, ring: Keyring): string {
  const { id, key } = ring[0];
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(`${version}.${id}.${context}`));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return [version, id, b64(nonce), b64(body)].join(".");
}

export function open(token: string, context: string, ring: Keyring): string {
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== version) throw new SecretError("format");
  const key = ring.find((k) => k.id === parts[1])?.key;
  if (!key) throw new SecretError("key");
  const nonce = Buffer.from(parts[2], "base64url");
  const body = Buffer.from(parts[3], "base64url");
  if (nonce.length !== 12 || body.length < 16) throw new SecretError("format");
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, nonce);
    decipher.setAAD(Buffer.from(`${version}.${parts[1]}.${context}`));
    decipher.setAuthTag(body.subarray(body.length - 16));
    return Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]).toString("utf8");
  } catch {
    throw new SecretError("tamper");
  }
}

// True while a stored value is still under an older key.
export function isStale(token: string, ring: Keyring): boolean {
  return token.split(".")[1] !== ring[0].id;
}

// What the owner sees in place of the link: the site, never the path or token.
export function maskFeedUrl(url: string): string {
  try {
    return `${new URL(url).hostname}/…`;
  } catch {
    return "…";
  }
}
