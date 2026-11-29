import dns from "node:dns";
import net from "node:net";
import { NextResponse } from "next/server";
import { Client } from "pg";
import { cleanDatabaseUrl, getConfiguredDatabaseUrl, isNeonDatabaseUrl, pool } from "@/lib/dbPool";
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

function probeTcp(host: string, port: number, timeoutMs = 2500): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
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

  // Run all address x port TCP checks in parallel so the proxy never hits 502.
  const tcpProbes = await Promise.all(
    addresses.slice(0, 3).flatMap(({ address }) =>
      ports.map(async (port) => {
        const res = await probeTcp(address, port);
        return { target: address, port, ...res };
      })
    )
  );

  return { host, dnsLatencyMs, addresses, dnsError, tcpProbes };
}

async function traceDirectHandshake(rawUrl: string, timeoutMs = 6000) {
  const t0 = Date.now();
  const stages: string[] = [];
  const isRemote = !rawUrl.includes("localhost") && !rawUrl.includes("127.0.0.1");
  const client = new Client({
    connectionString: rawUrl,
    ssl: isRemote ? { rejectUnauthorized: false } : undefined,
    connectionTimeoutMillis: timeoutMs,
  });

  const con = client.connection as NodeJS.EventEmitter;
  con.on("connect", () => stages.push(`tcp:${Date.now() - t0}ms`));
  con.on("sslconnect", () => stages.push(`ssl:${Date.now() - t0}ms`));
  con.on("authenticationSASL", () => stages.push(`sasl:${Date.now() - t0}ms`));
  con.on("authenticationOk", () => stages.push(`authOk:${Date.now() - t0}ms`));
  con.on("readyForQuery", () => stages.push(`ready:${Date.now() - t0}ms`));

  try {
    await client.connect();
    await client.query("SELECT 1");
    return { ok: true, latencyMs: Date.now() - t0, stages };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - t0,
      stages,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    await client.end().catch(() => {});
  }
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

function withBudget<T>(promise: Promise<T>, budgetMs: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} exceeded ${budgetMs}ms diagnostic budget`)), budgetMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function probeHttps(url: string, timeoutMs = 2500) {
  const start = Date.now();
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    return { url, ok: true, status: res.status, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      url,
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

async function collectNetworkDiagnostics(dbInfo: ParsedDbInfo, directInfo: ParsedDbInfo, isNeon: boolean) {
  const probeTargets: Array<Promise<Awaited<ReturnType<typeof probeHost>>>> = [];
  if (dbInfo.host) {
    const ports = isNeon ? [443] : Array.from(new Set([dbInfo.port ?? 5432, 5432, 6543]));
    probeTargets.push(probeHost(dbInfo.host, ports));
  }
  const projectRef = dbInfo.projectRef ?? directInfo.projectRef;
  if (projectRef) {
    probeTargets.push(probeHost(`db.${projectRef}.supabase.co`, [5432]));
  }

  const httpsTargets = [
    ...(isNeon && dbInfo.host ? [`https://${dbInfo.host}/sql`] : []),
    "https://console.neon.tech",
    ...(projectRef ? [`https://${projectRef}.supabase.co/rest/v1/`] : []),
  ];

  const [networkDiagnostics, httpsDiagnostics] = await Promise.all([
    Promise.all(probeTargets),
    Promise.all(httpsTargets.map((u) => probeHttps(u))),
  ]);

  return { networkDiagnostics, httpsDiagnostics };
}

export async function GET() {
  const rawUrl = getConfiguredDatabaseUrl();
  const isNeon = isNeonDatabaseUrl(rawUrl);
  const dbInfo = parseDbInfo(process.env.DATABASE_URL);
  const directInfo = parseDbInfo(process.env.DIRECT_URL);

  const envCheck = {
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    databaseUrlHost: dbInfo.host,
    databaseUrlPort: isNeon ? "443" : dbInfo.port ? String(dbInfo.port) : null,
    transport: isNeon ? "neon-http-443" : "pg-tcp",
    hasDirectUrl: Boolean(process.env.DIRECT_URL),
    directUrlHost: directInfo.host,
    directUrlPort: directInfo.port ? String(directInfo.port) : null,
    hasJwtSecret: Boolean(process.env.JWT_SECRET),
    nodeEnv: process.env.NODE_ENV,
    isVercel: Boolean(process.env.VERCEL),
  };

  if (!isNeon && dbInfo.host) {
    const { networkDiagnostics, httpsDiagnostics } = await collectNetworkDiagnostics(dbInfo, directInfo, false);
    const primaryProbe = networkDiagnostics.find((n) => n.host === dbInfo.host);
    const configuredPort = dbInfo.port ?? 5432;
    const primaryTcpReachable =
      primaryProbe?.tcpProbes.some((p) => p.port === configuredPort && p.ok) ?? false;

    if (!primaryTcpReachable) {
      return NextResponse.json(
        {
          status: "error",
          phase: "tcp",
          env: envCheck,
          poolStats: getPoolStats(),
          error: `Outbound TCP to ${dbInfo.host}:${configuredPort} failed from this host`,
          networkDiagnostics,
          httpsDiagnostics,
        },
        { status: 500 }
      );
    }
  }

  const startTime = Date.now();
  try {
    // 1. Test direct pool query within edge proxy budget
    const poolRes = await withBudget(
      pool.query("SELECT 1 AS pool_check, current_database() AS db_name, current_user AS db_user"),
      10000,
      "pool.query"
    );
    const poolLatency = Date.now() - startTime;

    // 2. Test Prisma query
    const prismaStartTime = Date.now();
    const adminCount = await withBudget(prisma.admin.count(), 8000, "prisma.admin.count");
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
    const [{ networkDiagnostics, httpsDiagnostics }, handshakeTrace] = await Promise.all([
      collectNetworkDiagnostics(dbInfo, directInfo, isNeon),
      !isNeon && rawUrl ? traceDirectHandshake(rawUrl, 6000) : Promise.resolve(null),
    ]);

    return NextResponse.json(
      {
        status: "error",
        phase: "query",
        env: envCheck,
        poolStats: getPoolStats(),
        latencyMs: errorLatency,
        error: error instanceof Error ? error.message : String(error),
        handshakeTrace,
        networkDiagnostics,
        httpsDiagnostics,
        stack: error instanceof Error ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}
