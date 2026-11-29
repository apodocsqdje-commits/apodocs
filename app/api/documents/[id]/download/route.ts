import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/dbPool";

export const dynamic = "force-dynamic";

interface DownloadDocRow {
  id: string;
  title: string;
  fileUrl: string;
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

function resolveContentType(ext: string, upstreamType: string | null): string {
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return upstreamType || "application/octet-stream";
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
  if (!id || !id.trim()) {
    return NextResponse.json({ error: "Document ID is required" }, { status: 400 });
  }

  try {
    const result = await pool.query<DownloadDocRow>(
      'SELECT id, title, "fileUrl" FROM "Document" WHERE id = $1 LIMIT 1',
      [id.trim()]
    );
    const doc = result.rows[0];
    if (!doc || !doc.fileUrl) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(doc.fileUrl);
    } catch {
      return NextResponse.json({ error: "Invalid file URL" }, { status: 502 });
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return NextResponse.json({ error: "Unsupported file URL protocol" }, { status: 400 });
    }

    const upstream = await fetch(parsedUrl.toString(), { cache: "no-store" });
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `Failed to fetch document (${upstream.status})` },
        { status: 502 }
      );
    }

    const ext = inferExtension(doc.fileUrl, upstream.headers.get("content-type"));
    const contentType = resolveContentType(ext, upstream.headers.get("content-type"));
    const safeTitle = (doc.title || "document")
      .replace(/[\\/:*?"<>|\r\n]+/g, "-")
      .trim()
      .slice(0, 100);
    const utf8Filename = `${safeTitle || "document"}${ext}`;
    const asciiFilename = buildAsciiFallbackName(doc.title || "document", ext);
    const isInline = request.nextUrl.searchParams.get("inline") === "1";
    const disposition = isInline ? "inline" : "attachment";

    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set(
      "Content-Disposition",
      `${disposition}; filename="${asciiFilename}"; filename*=UTF-8''${encodeURIComponent(utf8Filename)}`
    );
    headers.set("Cache-Control", "private, max-age=3600");
    headers.set("X-Content-Type-Options", "nosniff");

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) {
      headers.set("Content-Length", contentLength);
    }

    return new Response(upstream.body, {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error("Document download proxy error:", error);
    return NextResponse.json(
      { error: "Unable to download document at this time." },
      { status: 500 }
    );
  }
}
