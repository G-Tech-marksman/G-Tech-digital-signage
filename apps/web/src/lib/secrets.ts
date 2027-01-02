import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { jwtSecret } from "./config";

function encryptionKey() {
  return createHash("sha256").update(`signage-github-token:${jwtSecret()}`).digest();
}

/** Encrypt a secret for DB storage. Empty input stays empty. */
export function encryptSecret(plain: string): string {
  const value = plain.trim();
  if (!value) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

/** Decrypt a stored secret. Returns "" for empty/invalid payloads. */
export function decryptSecret(packed: string): string {
  const raw = (packed || "").trim();
  if (!raw) return "";
  const parts = raw.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return "";
  try {
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const data = Buffer.from(parts[3], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

/** Mask a secret for API responses — never return the full token. */
export function maskSecret(plain: string): string {
  const value = (plain || "").trim();
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  const keep = Math.min(4, Math.floor(value.length / 4));
  return `${value.slice(0, keep)}${"•".repeat(8)}${value.slice(-keep)}`;
}
