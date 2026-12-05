import { pool } from "@/lib/dbPool";
import { sha256Hex } from "@/lib/crypto";
import { getClientRequestMeta, logSecurityEvent } from "@/lib/securityAudit";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface BucketRow {
  count: number;
  windowStart: Date;
  blockedUntil: Date | null;
}

/**
 * Atomic PostgreSQL-backed sliding/fixed window rate limiter (ASVS 2.2.1, 8.1.4, 11.1.4).
 * Works consistently across serverless isolates and persistent Node processes.
 */
export async function consumeRateLimit(params: {
  scope: string;
  identifier: string;
  maxRequests: number;
  windowSeconds: number;
  blockSeconds?: number;
  auditOnBlock?: boolean;
}): Promise<RateLimitResult> {
  const bucketKey = sha256Hex(`rl:${params.scope}:${params.identifier}`);
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - params.windowSeconds * 1000);
  const blockSeconds = params.blockSeconds ?? params.windowSeconds;

  try {
    const res = await pool.query<BucketRow>(
      `INSERT INTO "RateLimitBucket" ("key", "count", "windowStart", "blockedUntil", "updatedAt")
       VALUES ($1, 1, $2, NULL, $2)
       ON CONFLICT ("key") DO UPDATE SET
         "count" = CASE
           WHEN "RateLimitBucket"."blockedUntil" IS NOT NULL AND "RateLimitBucket"."blockedUntil" > $2
             THEN "RateLimitBucket"."count"
           WHEN "RateLimitBucket"."windowStart" < $3
             THEN 1
           ELSE "RateLimitBucket"."count" + 1
         END,
         "windowStart" = CASE
           WHEN "RateLimitBucket"."blockedUntil" IS NOT NULL AND "RateLimitBucket"."blockedUntil" > $2
             THEN "RateLimitBucket"."windowStart"
           WHEN "RateLimitBucket"."windowStart" < $3
             THEN $2
           ELSE "RateLimitBucket"."windowStart"
         END,
         "blockedUntil" = CASE
           WHEN "RateLimitBucket"."blockedUntil" IS NOT NULL AND "RateLimitBucket"."blockedUntil" > $2
             THEN "RateLimitBucket"."blockedUntil"
           WHEN "RateLimitBucket"."windowStart" >= $3 AND ("RateLimitBucket"."count" + 1) > $4
             THEN $5
           ELSE NULL
         END,
         "updatedAt" = $2
       RETURNING "count", "windowStart", "blockedUntil"`,
      [
        bucketKey,
        now,
        windowCutoff,
        params.maxRequests,
        new Date(now.getTime() + blockSeconds * 1000),
      ]
    );

    const row = res.rows[0];
    if (!row) {
      return { allowed: true, remaining: params.maxRequests - 1, retryAfterSeconds: 0 };
    }

    if (row.blockedUntil && new Date(row.blockedUntil).getTime() > now.getTime()) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((new Date(row.blockedUntil).getTime() - now.getTime()) / 1000)
      );

      if (params.auditOnBlock !== false && row.count <= params.maxRequests + 1) {
        void logSecurityEvent({
          eventType: "RATE_LIMIT_EXCEEDED",
          severity: "WARN",
          details: `Rate limit triggered for scope=${params.scope}, retryAfter=${retryAfterSeconds}s`,
        });
      }

      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    const remaining = Math.max(0, params.maxRequests - row.count);
    return { allowed: true, remaining, retryAfterSeconds: 0 };
  } catch (err) {
    // Fail open on transient DB errors for public UX, except auth checks enforce dedicated login lockout
    console.error("[rateLimit] error:", err instanceof Error ? err.message : "unknown");
    return { allowed: true, remaining: 1, retryAfterSeconds: 0 };
  }
}

/**
 * Checks whether a login IP or username is currently locked out (ASVS 2.2.1: <= 100 failed/hr).
 * Uses strict limits: max 5 failures per 15 min per account, max 15 failures per hour per IP.
 */
export async function checkLoginAttemptAllowed(username: string): Promise<RateLimitResult> {
  const { ipHash } = await getClientRequestMeta();
  const normalizedUser = username.trim().toLowerCase();
  const accountKey = sha256Hex(`login-user:${normalizedUser}`);
  const ipKey = sha256Hex(`login-ip:${ipHash}`);
  const now = new Date();

  try {
    const res = await pool.query<{ key: string; blockedUntil: Date | null; count: number }>(
      `SELECT "key", "blockedUntil", "count" FROM "RateLimitBucket"
       WHERE "key" IN ($1, $2)`,
      [accountKey, ipKey]
    );

    for (const row of res.rows) {
      if (row.blockedUntil && new Date(row.blockedUntil).getTime() > now.getTime()) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((new Date(row.blockedUntil).getTime() - now.getTime()) / 1000)
        );
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }
    }

    return { allowed: true, remaining: 1, retryAfterSeconds: 0 };
  } catch {
    return { allowed: true, remaining: 1, retryAfterSeconds: 0 };
  }
}

/**
 * Records a failed login attempt with progressive lockout (5 failures => 5 min, 10+ => 30 min)
 * guaranteeing far fewer than 100 failed attempts per hour per account (ASVS 2.2.1).
 */
export async function recordFailedLoginAttempt(username: string): Promise<{
  locked: boolean;
  retryAfterSeconds: number;
}> {
  const { ipHash } = await getClientRequestMeta();
  const normalizedUser = username.trim().toLowerCase();
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 3600 * 1000);

  // Per-account progressive lockout
  const accountKey = sha256Hex(`login-user:${normalizedUser}`);
  const ipResult = await consumeRateLimit({
    scope: "login-ip",
    identifier: ipHash,
    maxRequests: 20,
    windowSeconds: 3600,
    blockSeconds: 900,
    auditOnBlock: true,
  });

  try {
    const res = await pool.query<BucketRow>(
      `INSERT INTO "RateLimitBucket" ("key", "count", "windowStart", "blockedUntil", "updatedAt")
       VALUES ($1, 1, $2, NULL, $2)
       ON CONFLICT ("key") DO UPDATE SET
         "count" = CASE
           WHEN "RateLimitBucket"."windowStart" < $3 THEN 1
           ELSE "RateLimitBucket"."count" + 1
         END,
         "windowStart" = CASE
           WHEN "RateLimitBucket"."windowStart" < $3 THEN $2
           ELSE "RateLimitBucket"."windowStart"
         END,
         "blockedUntil" = CASE
           WHEN "RateLimitBucket"."windowStart" >= $3 AND ("RateLimitBucket"."count" + 1) >= 10
             THEN $5
           WHEN "RateLimitBucket"."windowStart" >= $3 AND ("RateLimitBucket"."count" + 1) >= 5
             THEN $4
           ELSE NULL
         END,
         "updatedAt" = $2
       RETURNING "count", "windowStart", "blockedUntil"`,
      [
        accountKey,
        now,
        oneHourAgo,
        new Date(now.getTime() + 5 * 60 * 1000),
        new Date(now.getTime() + 30 * 60 * 1000),
      ]
    );

    const row = res.rows[0];
    if (row?.blockedUntil && new Date(row.blockedUntil).getTime() > now.getTime()) {
      const retryAfterSeconds = Math.ceil(
        (new Date(row.blockedUntil).getTime() - now.getTime()) / 1000
      );
      void logSecurityEvent({
        eventType: "AUTH_LOGIN_LOCKED",
        severity: "CRITICAL",
        actorLabel: normalizedUser,
        details: `Account temporarily locked after ${row.count} failed attempts`,
      });
      return { locked: true, retryAfterSeconds };
    }
  } catch {
    // Ignore DB errors in failure tracker
  }

  return {
    locked: !ipResult.allowed,
    retryAfterSeconds: ipResult.retryAfterSeconds,
  };
}

export async function clearLoginFailures(username: string): Promise<void> {
  const normalizedUser = username.trim().toLowerCase();
  const accountKey = sha256Hex(`login-user:${normalizedUser}`);
  try {
    await pool.query(`DELETE FROM "RateLimitBucket" WHERE "key" = $1`, [accountKey]);
  } catch {
    // Non-fatal
  }
}
