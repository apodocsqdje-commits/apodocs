import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/dbPool";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getClientRequestMeta, logSecurityEvent } from "@/lib/securityAudit";
import { getCurrentUser } from "@/lib/sessionPermissions";
import { isAllowedStorageUrl, isValidEntityId } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface DownloadDocRow {
  id: string;
  title: string;
  fileUrl: string;
  status: string;
  authorId: string | null;
}

function inferExtension(fileUrl: string, contentType: string | null): string {
  const urlMatch = /\.(pdf|png|jpe?g|webp|gif)(?:$|\?)/i.exec(fileUrl);
  if (urlMatch) {
    const ext = urlMatch[1].toLowerCase();
    return ext === "jpeg" ? ".jpg" : `.${ext}`;
  }
  const ct = (contentType || "").toLowerCase();
  if (ct.includes("pdf") || fileUrl.includes("/raw/upload/")) return ".pdf";
  if (ct.includes("png")) return ".png";
  if (ct.includes("webp")) return ".webp";
  if (ct.includes("gif")) return ".gif";
  if (ct.includes("jpeg") || ct.includes("jpg")) return ".jpg";
  return ".pdf";
}

function resolveSafeContentType(ext: string): string {
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "application/octet-stream";
}

function buildAsciiFallbackName(title: string, ext: string): string {
  const cleaned = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${cleaned || "apodocs-document"}${ext}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const cleanId = id?.trim() || "";
  if (!isValidEntityId(cleanId)) {
    return NextResponse.json({ error: "Document ID is invalid" }, { status: 400 });
  }

  try {
    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "doc-download",
      identifier: meta.ipHash,
      maxRequests: 90,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many download requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const result = await pool.query<DownloadDocRow>(
      `SELECT id, title, "fileUrl" AS "fileUrl", status::text AS "status", "authorId" AS "authorId"
       FROM "Document"
       WHERE id = $1
       LIMIT 1`,
      [cleanId]
    );

    const doc = result.rows[0];
    if (!doc || !doc.fileUrl) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    if (doc.status !== "APPROVED") {
      const user = await getCurrentUser();
      const isAuthorized =
        Boolean(user) &&
        (user!.role === "ADMIN" || (Boolean(doc.authorId) && user!.id === doc.authorId));

      if (!isAuthorized) {
        await logSecurityEvent({
          eventType: "ACCESS_DENIED",
          severity: "WARN",
          actorId: user?.id || null,
          actorLabel: user?.email || "anonymous",
          targetId: doc.id,
          details: `Unauthorized download attempt on ${doc.status} document`,
        });
        return NextResponse.json({ error: "Document not found" }, { status: 404 });
      }
    }

    if (!isAllowedStorageUrl(doc.fileUrl)) {
      await logSecurityEvent({
        eventType: "SSRF_BLOCKED",
        severity: "CRITICAL",
        targetId: doc.id,
        details: "Blocked non-allowlisted storage URL during document download",
      });
      return NextResponse.json({ error: "Document source not allowed" }, { status: 403 });
    }

    const isInline = request.nextUrl.searchParams.get("inline") === "1";
    const rangeHeader = request.headers.get("range");
    const fetchHeaders: HeadersInit = {};
    if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader)) {
      fetchHeaders["Range"] = rangeHeader;
    }

    const upstream = await fetch(doc.fileUrl, {
      headers: fetchHeaders,
      redirect: "error",
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: "Unable to retrieve file from storage" },
        { status: 502 }
      );
    }

    // Increment downloads counter asynchronously when full download is requested
    if (!isInline && !rangeHeader && doc.status === "APPROVED") {
      pool
        .query(`UPDATE "Document" SET "downloads" = "downloads" + 1 WHERE "id" = $1`, [doc.id])
        .catch(() => {});
    }

    const ext = inferExtension(doc.fileUrl, upstream.headers.get("content-type"));
    const contentType = resolveSafeContentType(ext);
    const asciiName = buildAsciiFallbackName(doc.title, ext);
    const utf8Name = encodeURIComponent(`${doc.title.replace(/[\r\n"/\\]/g, "_")}${ext}`);

    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set(
      "Content-Disposition",
      `${isInline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`
    );
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Content-Security-Policy", "sandbox; default-src 'none'");
    headers.set(
      "Cache-Control",
      doc.status === "APPROVED"
        ? "public, max-age=86400, s-maxage=86400"
        : "no-store, no-cache, must-revalidate, private"
    );

    for (const h of ["content-length", "content-range", "accept-ranges", "etag"]) {
      const val = upstream.headers.get(h);
      if (val) headers.set(h, val);
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch (err) {
    console.error("[download route] Failed:", err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      { error: "Unexpected download error" },
      { status: 500 }
    );
  }
}
