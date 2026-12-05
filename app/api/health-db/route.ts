import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getConfiguredDatabaseUrl, isNeonDatabaseUrl, pool } from "@/lib/dbPool";
import { prisma } from "@/lib/prisma";
import { randomHex } from "@/lib/crypto";
import { logSecurityEvent } from "@/lib/securityAudit";
import { requireAdminUser } from "@/lib/sessionPermissions";

export const dynamic = "force-dynamic";

function isAuthorizedMonitorToken(request: NextRequest): boolean {
  const configured = process.env.HEALTHCHECK_SECRET?.trim();
  if (!configured || configured.length < 16) return false;

  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const provided = authHeader.slice(7).trim();
  if (!provided) return false;

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(configured, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function jsonSecured(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": 'attachment; filename="api.json"',
    },
  });
}

export async function GET(request: NextRequest) {
  const hasBearerAccess = isAuthorizedMonitorToken(request);
  const admin = hasBearerAccess ? null : await requireAdminUser();

  if (!hasBearerAccess && !admin) {
    await logSecurityEvent({
      eventType: "ACCESS_DENIED",
      severity: "WARN",
      actorId: null,
      actorLabel: "anonymous",
      details: "Unauthorized /api/health-db access attempt blocked",
    });
    return jsonSecured({ status: "unauthorized" }, 401);
  }

  const rawUrl = getConfiguredDatabaseUrl();
  const isNeon = isNeonDatabaseUrl(rawUrl);

  const startTime = Date.now();
  try {
    await pool.query("SELECT 1");
    const poolLatencyMs = Date.now() - startTime;

    const prismaStartTime = Date.now();
    await prisma.user.count();
    const prismaLatencyMs = Date.now() - prismaStartTime;

    return jsonSecured({
      status: "ok",
      timestamp: new Date().toISOString(),
      transport: isNeon ? "neon-http-443" : "pg-tcp",
      pool: {
        ok: true,
        latencyMs: poolLatencyMs,
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      },
      prisma: {
        ok: true,
        latencyMs: prismaLatencyMs,
      },
    });
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`Health DB check failed [${errorId}]:`, error);
    return jsonSecured(
      {
        status: "error",
        errorId,
        timestamp: new Date().toISOString(),
      },
      500
    );
  }
}
