export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

/**
 * Curated set of common, breached, and platform-specific weak passwords (ASVS 2.1.7).
 * Checked case-insensitively after collapsing consecutive spaces.
 */
const BREACHED_PASSWORDS = new Set<string>([
  "123456789012",
  "1234567890123",
  "12345678901234",
  "000000000000",
  "111111111111",
  "password1234",
  "password12345",
  "password123456",
  "passwordpassword",
  "passw0rd1234",
  "qwertyuiop12",
  "qwerty123456",
  "azerty123456",
  "azertyuiop12",
  "admin1234567",
  "admin12345678",
  "administrator",
  "superadmin123",
  "superadmin2026",
  "letmein12345",
  "welcome12345",
  "iloveyou1234",
  "maroc1234567",
  "morocco12345",
  "nador1234567",
  "apodocs12345",
  "apodocs2025!",
  "apodocs2026!",
  "apodocs.qd.je@20202020",
  "changeme1234",
  "default12345",
  "abc123456789",
  "football1234",
  "monkey123456",
  "sunshine1234",
  "princess1234",
  "dragon123456",
  "trustno12345",
  "zaq12wsxcde3",
  "1qaz2wsx3edc",
  "qazwsxedcrfv",
]);

const FORBIDDEN_SUBSTRINGS = [
  "apodocs",
  "password",
  "motdepasse",
  "superadmin",
  "qwertyuiop",
  "azertyuiop",
  "123456789",
];

/**
 * Collapses consecutive multiple spaces to a single space without truncating
 * or enforcing character-class composition rules (ASVS 2.1.3, 2.1.4, 2.1.9).
 */
export function normalizePasswordSpaces(password: string): string {
  return password.replace(/ {2,}/g, " ");
}

export function isBreachedOrWeakPassword(rawPassword: string, username?: string): boolean {
  const normalized = normalizePasswordSpaces(rawPassword);
  const lower = normalized.toLowerCase();

  if (BREACHED_PASSWORDS.has(lower)) {
    return true;
  }

  // Reject single repeated characters (e.g., "aaaaaaaaaaaa")
  if (new Set(Array.from(normalized)).size <= 2) {
    return true;
  }

  // Reject if password contains the username directly
  const cleanUser = username?.trim().toLowerCase();
  if (cleanUser && cleanUser.length >= 3 && lower.includes(cleanUser)) {
    return true;
  }

  // Reject obvious service/dictionary exact wraps like "apodocs123456"
  for (const term of FORBIDDEN_SUBSTRINGS) {
    if (lower === term || lower.replace(/[^a-z0-9]/g, "") === term) {
      return true;
    }
    if (lower.startsWith(term) && lower.length - term.length <= 4) {
      return true;
    }
  }

  return false;
}

export interface PasswordValidationResult {
  valid: boolean;
  normalized: string;
  isBreached: boolean;
  errors: string[];
}

/**
 * Validates password against DGSSI / OWASP ASVS 2.1.1 - 2.1.4, 2.1.7, and 2.1.9:
 * - Minimum 12 characters after collapsing consecutive spaces
 * - Maximum 128 characters
 * - All printable Unicode characters (including spaces and emojis) allowed
 * - No arbitrary composition rules (uppercase/digits/symbols not forced)
 * - Breached / common passwords rejected
 */
export function validatePasswordPolicy(
  rawPassword: string,
  username?: string
): PasswordValidationResult {
  if (typeof rawPassword !== "string") {
    return {
      valid: false,
      normalized: "",
      isBreached: false,
      errors: ["Mot de passe invalide."],
    };
  }

  const normalized = normalizePasswordSpaces(rawPassword);
  const charCount = Array.from(normalized).length;
  const errors: string[] = [];

  if (charCount < MIN_PASSWORD_LENGTH) {
    errors.push(
      `Le mot de passe doit comporter au moins ${MIN_PASSWORD_LENGTH} caractères.`
    );
  }

  if (charCount > MAX_PASSWORD_LENGTH) {
    errors.push(
      `Le mot de passe ne doit pas dépasser ${MAX_PASSWORD_LENGTH} caractères.`
    );
  }

  // Disallow ASCII control characters (0x00-0x1F, 0x7F) while permitting all printable Unicode/spaces/emojis
  if (/[\u0000-\u001F\u007F]/.test(normalized)) {
    errors.push("Le mot de passe contient des caractères de contrôle non autorisés.");
  }

  const isBreached = isBreachedOrWeakPassword(normalized, username);
  if (isBreached) {
    errors.push(
      "Ce mot de passe est trop courant, compromis ou lié au nom du service. Veuillez en choisir un plus robuste."
    );
  }

  return {
    valid: errors.length === 0,
    normalized,
    isBreached,
    errors,
  };
}

export interface PasswordStrengthReport {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  colorClass: string;
  barWidthPercent: number;
  meetsMinimum: boolean;
  hint: string;
}

/**
 * Estimates password strength for the UI strength meter (ASVS 2.1.8)
 * based on length, character diversity, and breach check without forcing composition rules.
 */
export function evaluatePasswordStrength(
  rawPassword: string,
  username?: string
): PasswordStrengthReport {
  const normalized = normalizePasswordSpaces(rawPassword || "");
  const len = Array.from(normalized).length;

  if (len === 0) {
    return {
      score: 0,
      label: "Saisissez un mot de passe",
      colorClass: "bg-gray-200",
      barWidthPercent: 0,
      meetsMinimum: false,
      hint: `Minimum ${MIN_PASSWORD_LENGTH} caractères (une phrase secrète longue est idéale).`,
    };
  }

  if (isBreachedOrWeakPassword(normalized, username)) {
    return {
      score: 1,
      label: "Compromis / Trop faible",
      colorClass: "bg-rose-500",
      barWidthPercent: 25,
      meetsMinimum: false,
      hint: "Mot de passe courant ou prévisible détecté. Utilisez une phrase unique.",
    };
  }

  const uniqueChars = new Set(Array.from(normalized)).size;
  const wordCount = normalized.trim().split(/\s+/).filter(Boolean).length;

  if (len < MIN_PASSWORD_LENGTH) {
    return {
      score: 1,
      label: `Trop court (${len}/${MIN_PASSWORD_LENGTH})`,
      colorClass: "bg-rose-500",
      barWidthPercent: Math.min(40, Math.round((len / MIN_PASSWORD_LENGTH) * 40)),
      meetsMinimum: false,
      hint: `Ajoutez encore ${MIN_PASSWORD_LENGTH - len} caractère(s).`,
    };
  }

  if (len > MAX_PASSWORD_LENGTH) {
    return {
      score: 1,
      label: "Trop long",
      colorClass: "bg-rose-500",
      barWidthPercent: 100,
      meetsMinimum: false,
      hint: `Maximum ${MAX_PASSWORD_LENGTH} caractères autorisés.`,
    };
  }

  let points = 2;
  if (len >= 16 || wordCount >= 3) points += 1;
  if ((len >= 20 && uniqueChars >= 10) || (uniqueChars >= 12 && len >= 14)) points += 1;

  const score = Math.min(4, points) as 2 | 3 | 4;
  if (score === 2) {
    return {
      score: 2,
      label: "Acceptable",
      colorClass: "bg-amber-500",
      barWidthPercent: 55,
      meetsMinimum: true,
      hint: "Valide. Allongez-le à 16+ caractères pour une sécurité renforcée.",
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: "Fort",
      colorClass: "bg-emerald-500",
      barWidthPercent: 80,
      meetsMinimum: true,
      hint: "Bon niveau de résistance aux attaques hors ligne.",
    };
  }

  return {
    score: 4,
    label: "Très fort",
    colorClass: "bg-emerald-600",
    barWidthPercent: 100,
    meetsMinimum: true,
    hint: "Excellente robustesse cryptographique.",
  };
}
