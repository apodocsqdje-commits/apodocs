import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { getJwtSecretBytes } from "@/lib/crypto";

const SECURE_SESSION_COOKIE_NAME = "__Host-apodocs_session";
const LEGACY_SESSION_COOKIE_NAME = "apodocs_session";

const SENSITIVE_DOTFILE_PATTERNS = [
  /^\/\.git(\/|$)/i,
  /^\/\.svn(\/|$)/i,
  /^\/\.env/i,
  /^\/\.DS_Store$/i,
  /^\/Thumbs\.db$/i,
  /^\/\.htaccess$/i,
];

function isHttpsRequest(request: NextRequest): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;

  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
  }

  return request.nextUrl.protocol === "https:";
}

function getDynamicStorageOrigins(): string[] {
  const origins = new Set<string>([
    "https://res.cloudinary.com",
    "https://api.cloudinary.com",
  ]);
  for (const val of [process.env.S3_ENDPOINT, process.env.S3_PUBLIC_BASE_URL]) {
    const clean = val?.trim();
    if (!clean) continue;
    try {
      const u = new URL(clean);
      if (u.protocol === "https:") {
        origins.add(u.origin);
      }
    } catch {
      // Ignore malformed origin
    }
  }
  return Array.from(origins);
}

function buildContentSecurityPolicy(nonce: string, isHttps: boolean): string {
  const isDev = process.env.NODE_ENV === "development";
  const storageOrigins = getDynamicStorageOrigins().join(" ");
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' blob: data: ${storageOrigins}`,
    "font-src 'self' data:",
    `connect-src 'self' ${storageOrigins}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isHttps ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}

async function extractValidRoleFromJwt(
  token: string | undefined
): Promise<"ADMIN" | "PROFESSOR" | "STUDENT" | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes(), {
      algorithms: ["HS256"],
      issuer: "apodocs",
      audience: "apodocs-app",
    });
    const role = payload.role;
    if (
      payload.sub &&
      payload.sid &&
      payload.jti &&
      (role === "ADMIN" || role === "PROFESSOR" || role === "STUDENT")
    ) {
      return role;
    }
    return null;
  } catch {
    return null;
  }
}

function applySecurityHeaders(
  response: NextResponse,
  cspHeader: string,
  isHttps: boolean,
  isSensitiveRoute: boolean
): void {
  response.headers.set("Content-Security-Policy", cspHeader);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "same-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), browsing-topics=()"
  );
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  if (isHttps) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=15724800; includeSubDomains"
    );
  }

  if (isSensitiveRoute) {
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
    response.headers.set("Pragma", "no-cache");
  }
}

/**
 * Next.js 16 Security Proxy:
 * - Blocks hidden dotfiles (.git, .env, etc.)
 * - Optimistically enforces auth on /admin/*, /upload, and /my-submissions
 * - Injects per-request CSP nonces + presigned storage connect-src origins
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (SENSITIVE_DOTFILE_PATTERNS.some((pattern) => pattern.test(pathname))) {
    return new NextResponse(null, { status: 404 });
  }

  const isHttps = isHttpsRequest(request);
  const isAdminRoute = pathname.startsWith("/admin");
  const isProtectedAdminRoute = isAdminRoute && pathname !== "/admin/login";
  const isAuthenticatedAppRoute =
    pathname.startsWith("/upload") || pathname.startsWith("/my-submissions");

  const token =
    request.cookies.get(SECURE_SESSION_COOKIE_NAME)?.value ||
    request.cookies.get(LEGACY_SESSION_COOKIE_NAME)?.value;

  if (isProtectedAdminRoute || isAuthenticatedAppRoute) {
    const role = await extractValidRoleFromJwt(token);
    if (!role || (isProtectedAdminRoute && role !== "ADMIN")) {
      const targetLogin = isProtectedAdminRoute ? "/admin/login" : "/login";
      const loginUrl = new URL(targetLogin, request.url);
      if (!isProtectedAdminRoute) {
        loginUrl.searchParams.set("next", pathname);
      }
      const redirectResponse = NextResponse.redirect(loginUrl);
      const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
      applySecurityHeaders(
        redirectResponse,
        buildContentSecurityPolicy(nonce, isHttps),
        isHttps,
        true
      );
      return redirectResponse;
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const cspHeader = buildContentSecurityPolicy(nonce, isHttps);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  applySecurityHeaders(
    response,
    cspHeader,
    isHttps,
    isAdminRoute ||
      isAuthenticatedAppRoute ||
      pathname === "/login" ||
      pathname === "/register"
  );

  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|pdf\\.worker\\.min\\.mjs).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
