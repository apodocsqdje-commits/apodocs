import { type DegreeTrackCode } from "@/lib/appConfig";
import { NADOR_FACULTIES } from "@/lib/nadorData";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9._@-]{3,64}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[+\d][\d\s().-]{7,18}\d$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function isValidEntityId(value: unknown): value is string {
  return typeof value === "string" && (UUID_REGEX.test(value.trim()) || SAFE_ID_REGEX.test(value.trim()));
}

export function sanitizeTextInput(
  value: unknown,
  maxLength: number,
  options: { allowNewlines?: boolean } = {}
): string {
  if (typeof value !== "string") return "";
  const cleaned = options.allowNewlines
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    : value.replace(/[\u0000-\u001F\u007F]/g, " ");
  return cleaned.trim().slice(0, maxLength);
}

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username.trim());
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return clean.length >= 5 && clean.length <= 120 && EMAIL_REGEX.test(clean);
}

export function isValidPhone(phone: string): boolean {
  const clean = phone.trim();
  const digits = clean.replace(/\D/g, "");
  return PHONE_REGEX.test(clean) && digits.length >= 8 && digits.length <= 15;
}

export interface AcademicValidationResult {
  ok: true;
  degreeLevel: DegreeTrackCode;
  facultyId: string;
  facultyName: string;
  filiereId: string;
  filiereName: string;
  semesterNumber: number;
  moduleName: string;
}

/**
 * Positive allowlist validation of academic hierarchy against NADOR_FACULTIES (ASVS 5.1.3 / 5.1.4).
 * v1.0 active scope restricts submissions to LICENCE tracks across FEGN, FLLAN, FSAN, FSJPN.
 */
export function validateAcademicSelection(input: {
  facultyId: string;
  filiereId: string;
  semesterId: string;
  moduleName: string;
  degreeLevel?: DegreeTrackCode;
}): AcademicValidationResult | { ok: false; error: string } {
  const requestedDegree: DegreeTrackCode = input.degreeLevel ?? "LICENCE";
  if (requestedDegree !== "LICENCE") {
    return {
      ok: false,
      error: "النطاق الحالي للإصدار ApoDocs v1.0 مخصص حصرياً لسلك الإجازة (Licence).",
    };
  }

  const faculty = NADOR_FACULTIES.find((f) => f.id === input.facultyId);
  if (!faculty) {
    return { ok: false, error: "الكلية المحددة غير صالحة." };
  }

  const filiere = faculty.filieres.find(
    (fil) => fil.id === input.filiereId && (fil.degreeLevel ?? "LICENCE") === "LICENCE"
  );
  if (!filiere) {
    return { ok: false, error: "الشعبة أو المسلك غير صالح لهذه الكلية." };
  }

  const semester = filiere.semesters.find((sem) => sem.id === input.semesterId);
  if (!semester) {
    return { ok: false, error: "السداسي غير صالح لهذه الشعبة." };
  }

  const matchedModule = semester.modules.find((mod) => mod === input.moduleName);
  if (!matchedModule) {
    return { ok: false, error: "الوحدة الدراسية غير صالحة لهذا السداسي." };
  }

  const semesterNumber = Number.parseInt(semester.id.replace(/\D/g, ""), 10);
  if (!Number.isFinite(semesterNumber) || semesterNumber < 1 || semesterNumber > 12) {
    return { ok: false, error: "رقم السداسي غير صالح." };
  }

  return {
    ok: true,
    degreeLevel: "LICENCE",
    facultyId: faculty.id,
    facultyName: faculty.name,
    filiereId: filiere.id,
    filiereName: filiere.name,
    semesterNumber,
    moduleName: matchedModule,
  };
}

function getConfiguredCloudinaryCloudName(): string | null {
  const direct = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (direct) return direct;

  const url = process.env.CLOUDINARY_URL?.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.hostname || null;
  } catch {
    return null;
  }
}

function getConfiguredS3PublicOrigins(): string[] {
  const candidates = [
    process.env.S3_PUBLIC_BASE_URL?.trim(),
    process.env.S3_ENDPOINT?.trim(),
  ].filter((v): v is string => Boolean(v));

  const origins: string[] = [];
  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:") {
        origins.push(parsed.origin.toLowerCase());
      }
    } catch {
      // Ignore malformed env origin
    }
  }
  return origins;
}

/**
 * SSRF allowlist validation for stored asset URLs (Cloudinary or configured S3/R2/Supabase public origin).
 */
export function isAllowedStorageUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "443") return false;

    const host = parsed.hostname.toLowerCase();
    if (host === "res.cloudinary.com") {
      const configuredCloud = getConfiguredCloudinaryCloudName();
      if (configuredCloud && !parsed.pathname.startsWith(`/${configuredCloud}/`)) {
        return false;
      }
      return parsed.pathname.includes("/upload/");
    }

    const s3Origins = getConfiguredS3PublicOrigins();
    if (s3Origins.includes(parsed.origin.toLowerCase())) {
      return parsed.pathname.length > 1 && !parsed.pathname.includes("..");
    }

    return false;
  } catch {
    return false;
  }
}

/** Backwards alias kept clean for internal checks. */
export const isAllowedCloudinaryUrl = isAllowedStorageUrl;

/**
 * Neutralizes CSV/Spreadsheet formula injection (ASVS 5.3.1 / CWE-1236).
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const raw = String(value).replace(/\r\n|\r|\n/g, " ");
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
