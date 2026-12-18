import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";

export const MIN_SECRET_LENGTH = 4;
export const MAX_SECRET_LENGTH = 64;

export type StoredSecret = { algo: "scrypt"; salt: string; hash: string };

function scrypt(password: string, salt: Buffer, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCallback(password, salt, keylen, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

export function normalizeSecret(s: string): string {
  return (s || "").normalize("NFC").trim();
}

export function secretLength(s: string): number {
  return Array.from(normalizeSecret(s)).length;
}

export async function hashSecret(secret: string): Promise<StoredSecret> {
  const salt = randomBytes(16);
  const hash = await scrypt(normalizeSecret(secret), salt, 32);
  return { algo: "scrypt", salt: salt.toString("base64"), hash: hash.toString("base64") };
}

export async function verifySecret(secret: string, stored: StoredSecret): Promise<boolean> {
  if (!stored || stored.algo !== "scrypt") return false;
  const expected = Buffer.from(stored.hash, "base64");
  const actual = await scrypt(normalizeSecret(secret), Buffer.from(stored.salt, "base64"), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
