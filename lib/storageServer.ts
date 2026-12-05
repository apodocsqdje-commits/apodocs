import crypto from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { randomHex, sha256Hex } from "@/lib/crypto";
import { MAX_UPLOAD_BYTES } from "@/lib/fileValidation";
import { isAllowedStorageUrl } from "@/lib/validation";

export type DirectUploadTicket =
  | {
      provider: "s3";
      uploadUrl: string;
      publicUrl: string;
      fileKey: string;
      headers: Record<string, string>;
      expiresInSeconds: number;
    }
  | {
      provider: "cloudinary";
      uploadUrl: string;
      publicUrl: string;
      fileKey: string;
      fields: {
        api_key: string;
        timestamp: string;
        signature: string;
        folder: string;
        public_id: string;
      };
      expiresInSeconds: number;
    };

interface S3Config {
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  endpointUrl: string;
  publicBaseUrl: string;
  forcePathStyle: boolean;
}

function getS3Config(): S3Config | null {
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }

  const region = process.env.S3_REGION?.trim() || "auto";
  const endpointRaw =
    process.env.S3_ENDPOINT?.trim() || `https://s3.${region}.amazonaws.com`;
  const endpointUrl = endpointRaw.replace(/\/+$/, "");
  const forcePathStyle =
    process.env.S3_FORCE_PATH_STYLE === "true" || !endpointUrl.includes(".amazonaws.com");
  const publicBaseUrl = (
    process.env.S3_PUBLIC_BASE_URL?.trim() ||
    (forcePathStyle ? `${endpointUrl}/${bucket}` : `https://${bucket}.${new URL(endpointUrl).host}`)
  ).replace(/\/+$/, "");

  return {
    bucket,
    region,
    accessKeyId,
    secretAccessKey,
    endpointUrl,
    publicBaseUrl,
    forcePathStyle,
  };
}

function getCloudinaryCredentials(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} | null {
  const directCloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const directKey = process.env.CLOUDINARY_API_KEY?.trim();
  const directSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (directCloud && directKey && directSecret) {
    return { cloudName: directCloud, apiKey: directKey, apiSecret: directSecret };
  }

  const url = process.env.CLOUDINARY_URL?.trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const cloudName = parsed.hostname;
    const apiKey = decodeURIComponent(parsed.username);
    const apiSecret = decodeURIComponent(parsed.password);
    if (cloudName && apiKey && apiSecret) {
      return { cloudName, apiKey, apiSecret };
    }
  } catch {
    return null;
  }
  return null;
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function signAwsSigV4PresignedPut(
  s3: S3Config,
  objectKey: string,
  expiresInSeconds = 300
): { uploadUrl: string; publicUrl: string } {
  const endpoint = new URL(s3.endpointUrl);
  const host = s3.forcePathStyle ? endpoint.host : `${s3.bucket}.${endpoint.host}`;
  const origin = `${endpoint.protocol}//${host}`;
  const pathSegments = s3.forcePathStyle
    ? [s3.bucket, ...objectKey.split("/")]
    : objectKey.split("/");
  const canonicalUri = "/" + pathSegments.map(encodeRfc3986).join("/");

  const now = new Date();
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const amzDate = `${iso.slice(0, 8)}T${iso.slice(8, 14)}Z`;
  const dateStamp = iso.slice(0, 8);
  const credentialScope = `${dateStamp}/${s3.region}/s3/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${s3.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresInSeconds)],
    ["X-Amz-SignedHeaders", "content-type;host"],
  ];

  const canonicalQuery = queryParams
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const canonicalHeaders = `content-type:application/pdf\nhost:${host}\n`;
  const signedHeaders = "content-type;host";

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${s3.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, s3.region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  return {
    uploadUrl: `${origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    publicUrl: `${s3.publicBaseUrl}/${objectKey}`,
  };
}

/**
 * Generates a short-lived direct client upload ticket (S3/R2/Supabase presigned PUT
 * when S3_* env vars are configured, otherwise signed direct Cloudinary browser upload).
 */
export function createPresignedPdfUploadTicket(params: {
  facultyAcronym: string;
  userRole: "ADMIN" | "PROFESSOR" | "STUDENT";
}): DirectUploadTicket {
  const expiresInSeconds = 300;
  const safeFaculty = params.facultyAcronym.replace(/[^A-Z0-9]/gi, "").toLowerCase() || "nador";
  const roleTag = params.userRole.toLowerCase();
  const stamp = `${Date.now()}_${randomHex(8)}`;
  const s3 = getS3Config();

  if (s3) {
    const fileKey = `documents/${safeFaculty}/${roleTag}/apodocs_${stamp}.pdf`;
    const { uploadUrl, publicUrl } = signAwsSigV4PresignedPut(
      s3,
      fileKey,
      expiresInSeconds
    );
    return {
      provider: "s3",
      uploadUrl,
      publicUrl,
      fileKey,
      headers: {
        "Content-Type": "application/pdf",
      },
      expiresInSeconds,
    };
  }

  const cloud = getCloudinaryCredentials();
  if (!cloud) {
    throw new Error(
      "[storage] Aucun fournisseur de stockage configuré (S3_* ou CLOUDINARY_* requis)."
    );
  }

  const folder = `apodocs/${safeFaculty}/${roleTag}`;
  const publicId = `apodocs_${stamp}.pdf`;
  const timestamp = String(Math.floor(Date.now() / 1000));

  const signature = cloudinary.utils.api_sign_request(
    {
      folder,
      public_id: publicId,
      timestamp,
    },
    cloud.apiSecret
  );

  const fileKey = `${folder}/${publicId}`;
  return {
    provider: "cloudinary",
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloud.cloudName}/raw/upload`,
    publicUrl: `https://res.cloudinary.com/${cloud.cloudName}/raw/upload/${fileKey}`,
    fileKey,
    fields: {
      api_key: cloud.apiKey,
      timestamp,
      signature,
      folder,
      public_id: publicId,
    },
    expiresInSeconds,
  };
}

/**
 * Verifies a direct-uploaded PDF object in storage without downloading the entire file:
 * checks URL against allowlist (SSRF), confirms HTTP 200/206, verifies `%PDF-` magic header,
 * and enforces size <= MAX_UPLOAD_BYTES.
 */
export async function verifyUploadedPdfObject(
  fileUrl: string
): Promise<{ ok: true; sizeBytes: number | null } | { ok: false; error: string }> {
  if (!isAllowedStorageUrl(fileUrl)) {
    return { ok: false, error: "URL de stockage non autorisée." };
  }

  try {
    const res = await fetch(fileUrl, {
      method: "GET",
      headers: { Range: "bytes=0-31" },
      redirect: "error",
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        ok: false,
        error: "Le fichier PDF téléversé est introuvable dans le stockage.",
      };
    }

    let totalSize: number | null = null;
    const contentRange = res.headers.get("content-range");
    if (contentRange) {
      const m = /\/(\d+)$/.exec(contentRange);
      if (m) totalSize = Number.parseInt(m[1], 10);
    } else {
      const contentLen = res.headers.get("content-length");
      if (contentLen) totalSize = Number.parseInt(contentLen, 10);
    }

    if (totalSize !== null && (totalSize <= 0 || totalSize > MAX_UPLOAD_BYTES)) {
      return {
        ok: false,
        error: "La taille du fichier PDF dépasse la limite maximale de 25 Mo.",
      };
    }

    const reader = res.body?.getReader();
    let headBuf = Buffer.alloc(0);
    if (reader) {
      while (headBuf.length < 64) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        headBuf = Buffer.concat([headBuf, Buffer.from(value)]);
        if (headBuf.length >= 64) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
    } else {
      const ab = await res.arrayBuffer();
      headBuf = Buffer.from(ab.slice(0, 64));
    }

    const pdfIndex = headBuf.indexOf("%PDF-");
    if (pdfIndex < 0 || pdfIndex > 16) {
      return {
        ok: false,
        error: "Le fichier déposé n'est pas un document PDF valide (%PDF- manquant).",
      };
    }

    return { ok: true, sizeBytes: totalSize };
  } catch (error) {
    console.warn(
      "[storage] PDF verification warning:",
      error instanceof Error ? error.message : "unknown"
    );
    return {
      ok: false,
      error: "Impossible de vérifier l'intégrité du document PDF déposé.",
    };
  }
}

export function extractCloudinaryPublicId(url: string): string | null {
  if (!isAllowedStorageUrl(url)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.toLowerCase() !== "res.cloudinary.com") return null;

    const uploadParts = parsed.pathname.split(/\/upload\//);
    if (uploadParts.length < 2) return null;

    const segments = uploadParts[1].split("/");
    if (segments.length > 0 && /^v\d+$/.test(segments[0])) {
      segments.shift();
    }
    const publicId = segments.join("/");
    return publicId ? decodeURIComponent(publicId) : null;
  } catch {
    return null;
  }
}

async function deleteS3Object(s3: S3Config, objectKey: string): Promise<void> {
  const endpoint = new URL(s3.endpointUrl);
  const host = s3.forcePathStyle ? endpoint.host : `${s3.bucket}.${endpoint.host}`;
  const origin = `${endpoint.protocol}//${host}`;
  const pathSegments = s3.forcePathStyle
    ? [s3.bucket, ...objectKey.split("/")]
    : objectKey.split("/");
  const canonicalUri = "/" + pathSegments.map(encodeRfc3986).join("/");

  const now = new Date();
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const amzDate = `${iso.slice(0, 8)}T${iso.slice(8, 14)}Z`;
  const dateStamp = iso.slice(0, 8);
  const credentialScope = `${dateStamp}/${s3.region}/s3/aws4_request`;
  const payloadHash = sha256Hex("");

  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    "DELETE",
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${s3.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, s3.region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  await fetch(`${origin}${canonicalUri}`, {
    method: "DELETE",
    headers: {
      Host: host,
      "x-amz-date": amzDate,
      "x-amz-content-sha256": payloadHash,
      Authorization: `AWS4-HMAC-SHA256 Credential=${s3.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    redirect: "error",
  });
}

/**
 * Best-effort object deletion from S3-compatible storage or Cloudinary.
 */
export async function destroyStorageAsset(
  fileUrl: string,
  fileKey?: string | null
): Promise<void> {
  if (!isAllowedStorageUrl(fileUrl)) return;

  try {
    const parsed = new URL(fileUrl);
    if (parsed.hostname.toLowerCase() === "res.cloudinary.com") {
      const creds = getCloudinaryCredentials();
      if (!creds) return;
      cloudinary.config({
        cloud_name: creds.cloudName,
        api_key: creds.apiKey,
        api_secret: creds.apiSecret,
        secure: true,
      });
      const publicId = fileKey || extractCloudinaryPublicId(fileUrl);
      if (!publicId) return;

      const isPdf = /\.pdf($|\?)/i.test(fileUrl) || fileUrl.includes("/raw/upload/");
      const firstType: "raw" | "image" = isPdf ? "raw" : "image";
      const secondType: "raw" | "image" = firstType === "raw" ? "image" : "raw";
      const firstId = firstType === "image" ? publicId.replace(/\.[^/.]+$/, "") : publicId;
      const res = await cloudinary.uploader.destroy(firstId, {
        resource_type: firstType,
        invalidate: true,
      });
      if (res.result !== "ok") {
        const secondId = secondType === "image" ? publicId.replace(/\.[^/.]+$/, "") : publicId;
        await cloudinary.uploader.destroy(secondId, {
          resource_type: secondType,
          invalidate: true,
        });
      }
      return;
    }

    const s3 = getS3Config();
    if (s3) {
      const derivedKey =
        fileKey ||
        (fileUrl.startsWith(`${s3.publicBaseUrl}/`)
          ? decodeURIComponent(fileUrl.slice(s3.publicBaseUrl.length + 1))
          : null);
      if (derivedKey) {
        await deleteS3Object(s3, derivedKey);
      }
    }
  } catch (error) {
    console.warn(
      "[storage] Cleanup warning:",
      error instanceof Error ? error.message : "unknown"
    );
  }
}

/**
 * Returns configured external storage HTTPS origins for dynamic CSP directives.
 */
export function getStorageCspOrigins(): string[] {
  const origins = new Set<string>([
    "https://res.cloudinary.com",
    "https://api.cloudinary.com",
  ]);
  for (const envVal of [
    process.env.S3_ENDPOINT?.trim(),
    process.env.S3_PUBLIC_BASE_URL?.trim(),
  ]) {
    if (!envVal) continue;
    try {
      const parsed = new URL(envVal);
      if (parsed.protocol === "https:") {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin
    }
  }
  return Array.from(origins);
}
