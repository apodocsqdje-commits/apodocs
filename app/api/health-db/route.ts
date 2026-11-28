import dns from "node:dns";
import net from "node:net";
import { NextResponse } from "next/server";
import { cleanDatabaseUrl, pool } from "@/lib/dbPool";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

interface ParsedDbInfo {
  host: string | null;
  port: number | null;
  projectRef: string | null;
}

function parseDbInfo(raw: string | undefined): ParsedDbInfo {
  const cleaned = cleanDatabaseUrl(raw);
  if (!cleaned) return { host: null, port: null, projectRef: null };
  try {
    const u = new URL(cleaned);
    const userParts = decodeURIComponent(u.username).split(".");
    const projectRef = userParts.length === 2 && userParts[0] === "postgres" ? userParts[1] : null;
    return {
      host: u.hostname || null,
      port: u.port ? Number.parseInt(u.port, 10) : 5432,
      projectRef,
    };
  } catch {
    return { host: null, port: null, projectRef: null };
  }
}

function probeTcp(host: string, port: number, timeoutMs = 3000): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = net.createConnection({ host, port, timeout: timeoutMs }, () => {
      const latencyMs = Date.now() - start;
      socket.destroy();
      resolve({ ok: true, latencyMs });
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve({ ok: false, latencyMs: Date.now() - start, error: "TCP timeout" });
    });
    socket.on("error", (err) => {
      socket.destroy();
      resolve({ ok: false, latencyMs: Date.now() - start, error: err.message });
    });
  });
}

async function probeHost(host: string, ports: number[]) {
  const lookupStart = Date.now();
  let addresses: Array<{ address: string; family: number }> = [];
  let dnsError: string | null = null;
  try {
    addresses = await dns.promises.lookup(host, { all: true });
  } catch (err) {
    dnsError = err instanceof Error ? err.message : String(err);
  }
  const dnsLatencyMs = Date.now() - lookupStart;

  const tcpProbes: Array<{ target: string; port: number; ok: boolean; latencyMs: number; error?: string }> = [];
  for (const { address } of addresses.slice(0, 3)) {
    for (const port of ports) {
      const res = await probeTcp(address, port);
      tcpProbes.push({ target: address, port, ...res });
    }
  }

  return { host, dnsLatencyMs, addresses, dnsError, tcpProbes };
}

function getPoolStats() {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
    max: pool.options.max ?? null,
    idleTimeoutMillis: pool.options.idleTimeoutMillis ?? null,
    connectionTimeoutMillis: pool.options.connectionTimeoutMillis ?? null,
    keepAlive: pool.options.keepAlive ?? null,
  };
}

export async function GET() {
  const dbInfo = parseDbInfo(process.env.DATABASE_URL);
  const directInfo = parseDbInfo(process.env.DIRECT_URL);

  const envCheck = {
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    databaseUrlHost: dbInfo.host,
    databaseUrlPort: dbInfo.port ? String(dbInfo.port) : null,
    hasDirectUrl: Boolean(process.env.DIRECT_URL),
    directUrlHost: directInfo.host,
    directUrlPort: directInfo.port ? String(directInfo.port) : null,
    hasJwtSecret: Boolean(process.env.JWT_SECRET),
    nodeEnv: process.env.NODE_ENV,
    isVercel: Boolean(process.env.VERCEL),
  };

  const startTime = Date.now();
  try {
    // 1. Test direct pool query
    const poolRes = await pool.query("SELECT 1 AS pool_check, current_database() AS db_name, current_user AS db_user");
    const poolLatency = Date.now() - startTime;

    // 2. Test Prisma query
    const prismaStartTime = Date.now();
    const adminCount = await prisma.admin.count();
    const prismaLatency = Date.now() - prismaStartTime;

    return NextResponse.json({
      status: "ok",
      env: envCheck,
      poolStats: getPoolStats(),
      pool: {
        success: true,
        latencyMs: poolLatency,
        data: poolRes.rows[0],
      },
      prisma: {
        success: true,
        latencyMs: prismaLatency,
        adminCount,
      },
    });
  } catch (error) {
    const errorLatency = Date.now() - startTime;
    const targets: Array<Promise<Awaited<ReturnType<typeof probeHost>>>> = [];
    if (dbInfo.host) {
      const ports = Array.from(new Set([dbInfo.port ?? 5432, 5432, 6543]));
      targets.push(probeHost(dbInfo.host, ports));
    }
    const projectRef = dbInfo.projectRef ?? directInfo.projectRef;
    if (projectRef) {
      targets.push(probeHost(`db.${projectRef}.supabase.co`, [5432]));
    }
    const networkDiagnostics = await Promise.all(targets);

    return NextResponse.json(
      {
        status: "error",
        env: envCheck,
        poolStats: getPoolStats(),
        latencyMs: errorLatency,
        error: error instanceof Error ? error.message : String(error),
        networkDiagnostics,
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
