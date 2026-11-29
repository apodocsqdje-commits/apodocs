import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaNeonHttp } from "@prisma/adapter-neon";
import { getConfiguredDatabaseUrl, isNeonDatabaseUrl, pool } from "@/lib/dbPool";

/**
 * Prisma Client singleton for write paths and admin queries. Uses Neon's HTTP
 * adapter (port 443 fetch) when pointed at `.neon.tech`, otherwise shares the
 * `pg` pool from `lib/dbPool`.
 */
interface GlobalPrismaContext {
  prisma: PrismaClient | undefined;
}

const globalForPrisma = globalThis as unknown as GlobalPrismaContext;

const rawUrl = getConfiguredDatabaseUrl();
const adapter = isNeonDatabaseUrl(rawUrl)
  ? new PrismaNeonHttp(rawUrl, {})
  : new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

globalForPrisma.prisma = prisma;
