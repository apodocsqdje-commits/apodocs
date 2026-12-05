import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/crypto";

export type AuditSeverity = "INFO" | "WARN" | "CRITICAL";

export type SecurityEventType =
  | "AUTH_LOGIN_SUCCESS"
  | "AUTH_LOGIN_FAILED"
  | "AUTH_LOGIN_LOCKED"
  | "AUTH_LOGOUT"
  | "AUTH_PASSWORD_CHANGED"
  | "PASSWORD_CHANGED"
  | "PASSWORD_CHANGE_FAILED"
  | "AUTH_SESSION_REVOKED"
  | "SESSIONS_REVOKED"
  | "ACCESS_DENIED"
  | "RATE_LIMIT_EXCEEDED"
  | "UPLOAD_REJECTED"
  | "SSRF_BLOCKED"
  | "PROFESSOR_CREATED"
  | "STUDENT_REGISTERED"
  | "PROFESSOR_RULES_ACCEPTED"
  | "ADMIN_PASSWORD_RESET"
  | "USER_ENABLED"
  | "USER_SUSPENDED"
  | "USER_DELETED"
  | "PROFESSOR_PUBLISHED_DOC"
  | "STUDENT_SUBMITTED_SUMMARY"
  | "DOCUMENT_APPROVED"
  | "DOCUMENT_REJECTED"
  | "DOCUMENT_DELETED"
  | "BULK_APPROVED"
  | "BULK_REJECTED"
  | "BULK_DELETED"
  | "DATA_EXPORTED"
  | "UNEXPECTED_ERROR";

/**
 * Encodes CR, LF, tab, and control/ANSI sequences to prevent Log Injection (ASVS 7.3.1, CWE-117).
 */
export function sanitizeForLog(value: string | null | undefined, maxLen = 300): string {
  if (!value) return "";
  return value
    .replace(/\u001b\[[0-9;]*[a-zA-Z]/g, "")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, maxLen);
}

/**
 * Extracts raw client IP for rate-limit keying and hashed audit trails.
 * Never used for authentication or authorization bypass (ASVS 14.5.2).
 */
export async function getClientRequestMeta(): Promise<{
  rawIp: string;
  ipHash: string;
  userAgent: string;
}> {
  try {
    const headerList = await headers();
    const forwardedFor = headerList.get("x-forwarded-for");
    const realIp = headerList.get("x-real-ip");
    const cfIp = headerList.get("cf-connecting-ip");
    const rawIp =
      cfIp?.trim() ||
      forwardedFor?.split(",")[0]?.trim() ||
      realIp?.trim() ||
      "unknown";

    const ua = sanitizeForLog(headerList.get("user-agent") || "unknown", 180);
    const ipHash = sha256Hex(`ip:${rawIp}`).slice(0, 24);
    return { rawIp, ipHash, userAgent: ua };
  } catch {
    return {
      rawIp: "unknown",
      ipHash: sha256Hex("ip:unknown").slice(0, 24),
      userAgent: "unknown",
    };
  }
}

export interface LogSecurityEventInput {
  eventType: SecurityEventType;
  severity?: AuditSeverity;
  actorId?: string | null;
  actorLabel?: string | null;
  targetId?: string | null;
  details?: string | null;
  ipHash?: string;
  userAgent?: string;
}

/**
 * Records security-relevant events in UTC JSON format and persists them to SecurityAuditLog
 * without ever storing credentials, session tokens, or student PII (ASVS 7.1.1-7.1.4, 7.2.1-7.2.2, 7.3.4).
 */
export async function logSecurityEvent(input: LogSecurityEventInput): Promise<void> {
  const severity: AuditSeverity = input.severity || "INFO";
  let ipHash = input.ipHash;
  let userAgent = input.userAgent;

  if (!ipHash || !userAgent) {
    const meta = await getClientRequestMeta();
    ipHash = ipHash || meta.ipHash;
    userAgent = userAgent || meta.userAgent;
  }

  const safeActor = sanitizeForLog(input.actorLabel, 80) || null;
  const safeTarget = sanitizeForLog(input.targetId, 80) || null;
  const safeDetails = sanitizeForLog(input.details, 300) || null;
  const timestampUtc = new Date().toISOString();

  const structuredPayload = JSON.stringify({
    ts: timestampUtc,
    event: input.eventType,
    severity,
    actorId: input.actorId || null,
    actor: safeActor,
    targetId: safeTarget,
    ipHash,
    details: safeDetails,
  });

  if (severity === "CRITICAL" || severity === "WARN") {
    console.warn(`[SECURITY_AUDIT] ${structuredPayload}`);
  } else {
    console.info(`[SECURITY_AUDIT] ${structuredPayload}`);
  }

  try {
    await prisma.securityAuditLog.create({
      data: {
        eventType: input.eventType,
        severity,
        actorId: input.actorId || null,
        actorLabel: safeActor,
        targetId: safeTarget,
        ipHash,
        userAgent,
        details: safeDetails,
      },
    });
  } catch (err) {
    // Audit persistence failure must not break primary flow, but record safely
    console.error("[SECURITY_AUDIT_PERSIST_FAIL]", err instanceof Error ? err.message : "unknown");
  }
}
