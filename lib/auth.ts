import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getJwtSecretBytes, randomBase64Url, sha256Hex } from "@/lib/crypto";
import { getClientRequestMeta } from "@/lib/securityAudit";

export type { UserRole };

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  sessionId: string;
}

export const SECURE_SESSION_COOKIE_NAME = "__Host-apodocs_session";
export const LEGACY_SESSION_COOKIE_NAME = "apodocs_session";

// Aligned with DGSSI / ASVS 3.3.2 (N2): 12h absolute max & 30m idle timeout
export const SESSION_ABSOLUTE_MAX_SECONDS = 12 * 60 * 60;
export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const LAST_ACTIVE_TOUCH_INTERVAL_MS = 60 * 1000;

const JWT_ISSUER = "apodocs";
const JWT_AUDIENCE = "apodocs-app";

export async function isHttpsContext(): Promise<boolean> {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;

  try {
    const headerList = await headers();
    const forwardedProto = headerList.get("x-forwarded-proto");
    if (forwardedProto) {
      const firstProto = forwardedProto.split(",")[0]?.trim().toLowerCase();
      return firstProto === "https";
    }

    const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "").toLowerCase();
    const isLocalOrLanHost =
      host.startsWith("localhost") ||
      host.startsWith("127.0.0.1") ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);

    if (process.env.NODE_ENV === "production" && host && !isLocalOrLanHost) {
      return true;
    }
  } catch {
    // Outside request context
  }

  return false;
}

function isValidRole(value: unknown): value is UserRole {
  return value === "ADMIN" || value === "PROFESSOR" || value === "STUDENT";
}

export async function verifyStatelessSessionToken(
  token: string | undefined
): Promise<(SessionUser & { jti: string }) | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    const id = typeof payload.sub === "string" ? payload.sub : "";
    const email = typeof payload.email === "string" ? payload.email : "";
    const name = typeof payload.name === "string" ? payload.name : "";
    const role = isValidRole(payload.role) ? payload.role : null;
    const sessionId = typeof payload.sid === "string" ? payload.sid : "";
    const jti = typeof payload.jti === "string" ? payload.jti : "";

    if (!id || !email || !role || !sessionId || !jti) {
      return null;
    }

    return { id, email, name, role, sessionId, jti };
  } catch {
    return null;
  }
}

export async function createUserSession(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): Promise<{ token: string; sessionId: string }> {
  const jtiSecret = randomBase64Url(32);
  const tokenHash = sha256Hex(jtiSecret);
  const meta = await getClientRequestMeta();
  const expiresAt = new Date(Date.now() + SESSION_ABSOLUTE_MAX_SECONDS * 1000);

  const created = await prisma.userSession.create({
    data: {
      tokenHash,
      userId: user.id,
      role: user.role,
      userAgent: meta.userAgent,
      ipHash: meta.ipHash,
      expiresAt,
      lastActiveAt: new Date(),
    },
    select: { id: true },
  });

  const token = await new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
    sid: created.id,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setJti(jtiSecret)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(getJwtSecretBytes());

  return { token, sessionId: created.id };
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const useSecure = await isHttpsContext();
  const targetName = useSecure ? SECURE_SESSION_COOKIE_NAME : LEGACY_SESSION_COOKIE_NAME;
  const staleName = useSecure ? LEGACY_SESSION_COOKIE_NAME : SECURE_SESSION_COOKIE_NAME;

  cookieStore.delete(staleName);
  cookieStore.set(targetName, token, {
    httpOnly: true,
    secure: useSecure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_ABSOLUTE_MAX_SECONDS,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get(SECURE_SESSION_COOKIE_NAME)?.value ||
      cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value;

    const claims = await verifyStatelessSessionToken(token);
    if (!claims) return null;

    const sessionRecord = await prisma.userSession.findUnique({
      where: { id: claims.sessionId },
      select: {
        id: true,
        userId: true,
        tokenHash: true,
        role: true,
        lastActiveAt: true,
        expiresAt: true,
        revokedAt: true,
        user: {
          select: {
            isActive: true,
            email: true,
            name: true,
            role: true,
          },
        },
      },
    });

    if (
      !sessionRecord ||
      sessionRecord.revokedAt ||
      !sessionRecord.user?.isActive ||
      sessionRecord.userId !== claims.id
    ) {
      return null;
    }

    const now = Date.now();
    if (sessionRecord.expiresAt.getTime() <= now) {
      return null;
    }
    if (now - sessionRecord.lastActiveAt.getTime() > SESSION_IDLE_TIMEOUT_MS) {
      return null;
    }

    const expectedBuf = Buffer.from(sessionRecord.tokenHash, "hex");
    const providedBuf = Buffer.from(sha256Hex(claims.jti), "hex");
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return null;
    }

    if (now - sessionRecord.lastActiveAt.getTime() >= LAST_ACTIVE_TOUCH_INTERVAL_MS) {
      await prisma.userSession
        .update({
          where: { id: sessionRecord.id },
          data: { lastActiveAt: new Date(now) },
        })
        .catch(() => {});
    }

    return {
      id: sessionRecord.userId,
      email: sessionRecord.user.email,
      name: sessionRecord.user.name,
      role: sessionRecord.user.role,
      sessionId: sessionRecord.id,
    };
  } catch {
    return null;
  }
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(SECURE_SESSION_COOKIE_NAME)?.value ||
    cookieStore.get(LEGACY_SESSION_COOKIE_NAME)?.value;

  const claims = await verifyStatelessSessionToken(token);
  if (claims) {
    await prisma.userSession
      .updateMany({
        where: { id: claims.sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }

  for (const name of [
    SECURE_SESSION_COOKIE_NAME,
    LEGACY_SESSION_COOKIE_NAME,
    "__Host-admin_session",
    "admin_session",
    "__Host-apodocs_uploader",
    "apodocs_uploader",
  ]) {
    cookieStore.set(name, "", {
      httpOnly: true,
      secure: name.startsWith("__Host-") ? true : await isHttpsContext(),
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
}

export async function revokeOtherUserSessions(
  userId: string,
  keepSessionId?: string
): Promise<number> {
  const res = await prisma.userSession.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(keepSessionId ? { id: { not: keepSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
  return res.count;
}

export async function revokeAllUserSessions(userId: string): Promise<number> {
  const res = await prisma.userSession.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
  return res.count;
}
