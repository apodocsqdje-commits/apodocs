import { Pool } from "pg";

/**
 * Shared PostgreSQL pool used by both Prisma's adapter and the raw read paths.
 * Kept in its own module so hot read routes can import `pg` without importing
 * (or constructing) Prisma Client at all.
 */

interface GlobalPoolContext {
  pgPool: Pool | undefined;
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

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(parsed, max);
}

function createPool(): Pool {
  const rawUrl = cleanDatabaseUrl(process.env.DATABASE_URL || process.env.DIRECT_URL);

  if (!rawUrl) {
    console.error(
      "[db] DATABASE_URL is not set in environment variables. Database queries will fail."
    );
    const dummyPool = new Pool({
      connectionTimeoutMillis: 500,
      host: "unconfigured-database-url.invalid",
    });
    dummyPool.on("error", () => {});
    return dummyPool;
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

  const p = new Pool({
    connectionString: rawUrl,
    ssl: isRemote ? { rejectUnauthorized: false } : undefined,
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
