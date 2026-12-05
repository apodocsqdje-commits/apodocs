import { Pool as PgPool } from "pg";
import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";

/**
 * Shared PostgreSQL pool used by both Prisma's adapter and the raw read paths.
 * Uses Neon's HTTP (`443`) transport when `DATABASE_URL` points to `.neon.tech`
 * so environments blocking outbound TCP 5432/6543 still query Postgres cleanly.
 */

interface GlobalPoolContext {
  pgPool: PgPool | undefined;
}

const globalForPool = globalThis as unknown as GlobalPoolContext;

/** Strip optional surrounding quotes and whitespace from env-provided DB URLs. */
export function cleanDatabaseUrl(url: string | undefined): string {
  if (!url) return "";
  let cleaned = url.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

export function getConfiguredDatabaseUrl(): string {
  return cleanDatabaseUrl(process.env.DATABASE_URL || process.env.DIRECT_URL);
}

export function isNeonDatabaseUrl(url: string | undefined): boolean {
  const cleaned = cleanDatabaseUrl(url);
  if (!cleaned) return false;
  try {
    return new URL(cleaned).hostname.endsWith(".neon.tech");
  } catch {
    return cleaned.includes(".neon.tech");
  }
}

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(parsed, max);
}

function createPool(): PgPool {
  const rawUrl = getConfiguredDatabaseUrl();

  if (!rawUrl) {
    console.error(
      "[db] DATABASE_URL is not set in environment variables. Database queries will fail."
    );
    const dummyPool = new PgPool({
      connectionTimeoutMillis: 500,
      host: "unconfigured-database-url.invalid",
    });
    dummyPool.on("error", () => {});
    return dummyPool;
  }

  if (isNeonDatabaseUrl(rawUrl)) {
    // Send Pool.query() over HTTPS fetch (port 443) so environments that block
    // outbound PostgreSQL TCP (5432/6543) still execute queries reliably.
    neonConfig.poolQueryViaFetch = true;
    if (typeof globalThis.WebSocket !== "undefined") {
      neonConfig.webSocketConstructor = globalThis.WebSocket;
    }
    const neonPool = new NeonPool({ connectionString: rawUrl });
    neonPool.on("error", (err: Error) => {
      console.error("Unexpected error on idle Neon pool client:", err);
    });
    return neonPool as unknown as PgPool;
  }

  // Only treat actual serverless runtimes as ephemeral; persistent Node/Docker
  // deployments with NODE_ENV=production should keep a healthy multi-connection pool.
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
  );

  const maxPoolSize = parsePositiveInt(
    process.env.PG_MAX_POOL,
    isServerless ? 3 : 10,
    1,
    50
  );
  const connectionTimeoutMillis = parsePositiveInt(
    process.env.PG_CONNECT_TIMEOUT_MS,
    25000,
    1000,
    60000
  );
  const idleTimeoutMillis = isServerless ? 5000 : 30000;

  const isRemote =
    !rawUrl.includes("localhost") && !rawUrl.includes("127.0.0.1");
  const rejectUnauthorized = process.env.PG_SSL_REJECT_UNAUTHORIZED !== "false";
  const sslCa = process.env.PG_SSL_CA?.replace(/\\n/g, "\n");

  const p = new PgPool({
    connectionString: rawUrl,
    ssl: isRemote
      ? {
          rejectUnauthorized,
          ...(sslCa ? { ca: sslCa } : {}),
        }
      : undefined,
    max: maxPoolSize,
    idleTimeoutMillis,
    connectionTimeoutMillis,
    // Keep idle sockets alive on persistent containers to avoid paying cold TLS/SASL handshakes
    keepAlive: !isServerless,
    ...(isServerless ? {} : { keepAliveInitialDelayMillis: 10000 }),
    application_name: "apodocs",
  });

  p.on("error", (err) => {
    console.error("Unexpected error on idle PostgreSQL pool client:", err);
  });

  return p;
}

export const pool = globalForPool.pgPool ?? createPool();
// Always bind to globalThis so every module graph (RSC, server actions, route
// handlers) reuses the same pool instead of creating a new one per import.
globalForPool.pgPool = pool;
