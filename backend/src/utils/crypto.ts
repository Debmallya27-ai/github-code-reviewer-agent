import crypto from "crypto";

const keyFromEnv = () => {
  const raw = process.env.ENCRYPTION_KEY || "";
  // accept hex or base64; normalize to 32 bytes
  if (!raw) throw new Error("ENCRYPTION_KEY missing");
  let key: Buffer;
  if (/^[0-9a-fA-F]+$/.test(raw) && raw.length === 64) key = Buffer.from(raw, "hex");
  else key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("ENCRYPTION_KEY must be 32 bytes (hex 64 chars or base64)");
  return key;
};

const ALG = "aes-256-gcm";
const KEY = keyFromEnv();

export type EncBlob = { ciphertext: string; iv: string; tag: string };

export function encryptToBlob(plain: string): EncBlob {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALG, KEY, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
  };
}

export function decryptFromBlob(blob: EncBlob): string {
  const iv = Buffer.from(blob.iv, "base64");
  const tag = Buffer.from(blob.tag, "base64");
  const ciphertext = Buffer.from(blob.ciphertext, "base64");
  const decipher = crypto.createDecipheriv(ALG, KEY, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString("utf8");
}
