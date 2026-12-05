import crypto from "node:crypto";
import bcrypt from "bcryptjs";

const PBKDF2_ITERATIONS = 310_000;
const PBKDF2_KEYLEN = 64;
const PBKDF2_DIGEST = "sha512";
const SALT_BYTES = 16; // 128-bit salt (ASVS 2.4.2 requires >= 32 bits)

interface EphemeralKeyStore {
  __apodocsEphemeralJwtSecret?: string;
}

const globalKeys = globalThis as unknown as EphemeralKeyStore;

/**
 * Resolves the cryptographic signing secret from the environment.
 * Fails closed in production runtime if JWT_SECRET is missing or weak (< 32 chars).
 */
export function getJwtSecretBytes(): Uint8Array {
  const configured = process.env.JWT_SECRET?.trim();
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

  if (configured && configured.length >= 32) {
    return new TextEncoder().encode(configured);
  }

  if (process.env.NODE_ENV === "production" && !isBuildPhase) {
    throw new Error(
      "[security] JWT_SECRET must be configured in environment variables with at least 32 characters."
    );
  }

  if (!globalKeys.__apodocsEphemeralJwtSecret) {
    globalKeys.__apodocsEphemeralJwtSecret = crypto.randomBytes(32).toString("hex");
  }

  return new TextEncoder().encode(globalKeys.__apodocsEphemeralJwtSecret);
}

/**
 * Derives a 256-bit key for AES-256-GCM field encryption using HKDF-SHA256.
 * Prefers dedicated DATA_ENCRYPTION_KEY when set; otherwise domain-separates from JWT_SECRET.
 */
function getFieldEncryptionKey(): Buffer {
  const explicitKey = process.env.DATA_ENCRYPTION_KEY?.trim();
  const masterMaterial =
    explicitKey && explicitKey.length >= 32
      ? Buffer.from(explicitKey, "utf8")
      : Buffer.from(getJwtSecretBytes());

  const derived = crypto.hkdfSync(
    "sha256",
    masterMaterial,
    Buffer.from("apodocs-hkdf-salt-v1", "utf8"),
    Buffer.from("apodocs-pii-aes256gcm-v1", "utf8"),
    32
  );
  return Buffer.from(derived);
}

/**
 * Derives a separate HMAC key for signed non-admin tokens (e.g., anonymous uploader cookies).
 */
function getHmacSigningKey(): Buffer {
  const derived = crypto.hkdfSync(
    "sha256",
    Buffer.from(getJwtSecretBytes()),
    Buffer.from("apodocs-hkdf-salt-v1", "utf8"),
    Buffer.from("apodocs-opaque-hmac-v1", "utf8"),
    32
  );
  return Buffer.from(derived);
}

function getPasswordPepper(): string {
  return process.env.PASSWORD_PEPPER?.trim() || "";
}

function applyPasswordPepper(normalizedPassword: string, usePepper: boolean): Buffer {
  if (!usePepper) {
    return Buffer.from(normalizedPassword, "utf8");
  }
  const pepper = getPasswordPepper();
  if (!pepper) {
    return Buffer.from(normalizedPassword, "utf8");
  }
  return crypto.createHmac("sha256", pepper).update(normalizedPassword, "utf8").digest();
}

/**
 * Normalizes consecutive spaces per ASVS 2.1.1 / 2.1.3 without trimming or truncating.
 */
export function normalizePasswordInput(password: string): string {
  return password.replace(/ {2,}/g, " ");
}

/**
 * Hashes a password using PBKDF2-HMAC-SHA512 (310,000 iterations, 128-bit CSPRNG salt),
 * optionally keyed with PASSWORD_PEPPER (ASVS 2.1.2, 2.1.3, 2.4.1-2.4.5).
 */
export function hashPassword(rawPassword: string): string {
  const normalized = normalizePasswordInput(rawPassword);
  const salt = crypto.randomBytes(SALT_BYTES);
  const hasPepper = Boolean(getPasswordPepper());
  const input = applyPasswordPepper(normalized, hasPepper);
  const derived = crypto.pbkdf2Sync(
    input,
    salt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEYLEN,
    PBKDF2_DIGEST
  );

  const variant = hasPepper ? "p1" : "v1";
  return `pbkdf2_sha512$${variant}$${PBKDF2_ITERATIONS}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

/**
 * Verifies a password against either PBKDF2-SHA512 or legacy bcrypt hashes.
 * Returns `needsRehash: true` when a legacy hash or older work factor should be upgraded.
 */
export async function verifyPassword(
  rawPassword: string,
  storedHash: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!rawPassword || !storedHash) {
    return { valid: false, needsRehash: false };
  }

  const normalized = normalizePasswordInput(rawPassword);

  if (storedHash.startsWith("pbkdf2_sha512$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 5) {
      return { valid: false, needsRehash: false };
    }
    const [, variant, iterStr, saltB64, expectedB64] = parts;
    const iterations = Number.parseInt(iterStr, 10);
    if (!Number.isFinite(iterations) || iterations < 100_000) {
      return { valid: false, needsRehash: false };
    }

    const usePepper = variant === "p1";
    if (usePepper && !getPasswordPepper()) {
      return { valid: false, needsRehash: false };
    }

    const salt = Buffer.from(saltB64, "base64url");
    const expected = Buffer.from(expectedB64, "base64url");
    const input = applyPasswordPepper(normalized, usePepper);
    const derived = crypto.pbkdf2Sync(
      input,
      salt,
      iterations,
      expected.length,
      PBKDF2_DIGEST
    );

    const valid =
      derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    const shouldUpgradePepper = Boolean(getPasswordPepper()) && !usePepper;
    const needsRehash = valid && (iterations < PBKDF2_ITERATIONS || shouldUpgradePepper);
    return { valid, needsRehash };
  }

  // Backward-compatible verification for existing bcrypt ($2a$/$2b$/$2y$) records
  if (/^\$2[aby]\$\d{2}\$/.test(storedHash)) {
    const valid =
      (await bcrypt.compare(normalized, storedHash)) ||
      (normalized !== rawPassword.trim() && (await bcrypt.compare(rawPassword.trim(), storedHash)));
    return { valid, needsRehash: valid };
  }

  return { valid: false, needsRehash: false };
}

/**
 * Constant-effort dummy password check to prevent timing-based username enumeration.
 */
export function dummyPasswordVerify(): void {
  const dummySalt = Buffer.from("apodocs-timing-guard", "utf8");
  crypto.pbkdf2Sync("dummy-password-value", dummySalt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST);
}

/**
 * Encrypts sensitive PII (such as Document.realName) at rest using AES-256-GCM
 * with a unique 96-bit CSPRNG IV per value (ASVS 6.1.1, 6.2.2, 6.2.6, 6.2.7).
 */
export function encryptSensitiveText(plaintext: string): string {
  const key = getFieldEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("base64url")}:${authTag.toString("base64url")}:${ciphertext.toString("base64url")}`;
}

/**
 * Decrypts AES-256-GCM encrypted text while passing through legacy unencrypted values.
 * Fails closed on tampered ciphertext without leaking cryptographic oracle details (ASVS 6.2.1).
 */
export function decryptSensitiveText(stored: string | null | undefined): string | null {
  if (!stored) return null;
  if (!stored.startsWith("enc:v1:")) {
    return stored;
  }

  const parts = stored.split(":");
  if (parts.length !== 5) {
    return "[Donnée protégée indisponible]";
  }

  try {
    const iv = Buffer.from(parts[2], "base64url");
    const authTag = Buffer.from(parts[3], "base64url");
    const ciphertext = Buffer.from(parts[4], "base64url");

    const key = getFieldEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return "[Donnée protégée indisponible]";
  }
}

export function randomHex(byteLength = 16): string {
  return crypto.randomBytes(byteLength).toString("hex");
}

export function randomBase64Url(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString("base64url");
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function signHmacValue(payload: string): string {
  const key = getHmacSigningKey();
  const sig = crypto.createHmac("sha256", key).update(payload, "utf8").digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyHmacValue(signedValue: string | undefined | null): string | null {
  if (!signedValue) return null;
  const lastDot = signedValue.lastIndexOf(".");
  if (lastDot <= 0) return null;
  const payload = signedValue.slice(0, lastDot);
  const providedSig = signedValue.slice(lastDot + 1);
  if (!payload || !providedSig) return null;

  const key = getHmacSigningKey();
  const expectedSig = crypto
    .createHmac("sha256", key)
    .update(payload, "utf8")
    .digest("base64url");

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return payload;
}
