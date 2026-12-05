export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MiB

export type ValidatedFileInfo =
  | {
      ok: true;
      kind: "pdf" | "image";
      mime: "application/pdf" | "image/jpeg" | "image/png" | "image/webp" | "image/gif";
      ext: ".pdf" | ".jpg" | ".png" | ".webp" | ".gif";
    }
  | {
      ok: false;
      error: string;
    };

function startsWithAscii(buffer: Buffer, offset: number, text: string): boolean {
  if (buffer.length < offset + text.length) return false;
  return buffer.subarray(offset, offset + text.length).toString("ascii") === text;
}

function containsDangerousTextHeader(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, Math.min(512, buffer.length))
    .toString("utf8")
    .trimStart()
    .toLowerCase();

  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.startsWith("<script")
  );
}

/**
 * Validates an uploaded buffer solely by inspecting its magic bytes (ASVS 12.1.1, 12.2.1, 5.2.7).
 * Explicitly rejects SVGs, HTML, XML, ZIP/DOCX polyglots, scripts, and executables.
 */
export function validateUploadedFileBuffer(
  buffer: Buffer,
  options: { allowPdf?: boolean; allowImages?: boolean } = {
    allowPdf: true,
    allowImages: true,
  }
): ValidatedFileInfo {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, error: "Le fichier fourni est vide." };
  }

  if (buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "Le fichier dépasse la taille maximale autorisée de 25 Mo.",
    };
  }

  if (containsDangerousTextHeader(buffer)) {
    return {
      ok: false,
      error: "Format SVG, HTML ou XML non autorisé pour des raisons de sécurité.",
    };
  }

  // PDF: "%PDF-" (must appear within first 1024 bytes, usually offset 0)
  if (options.allowPdf !== false) {
    const pdfOffset = buffer.subarray(0, Math.min(1024, buffer.length)).indexOf("%PDF-");
    if (pdfOffset === 0 || (pdfOffset > 0 && pdfOffset < 16)) {
      return {
        ok: true,
        kind: "pdf",
        mime: "application/pdf",
        ext: ".pdf",
      };
    }
  }

  if (options.allowImages !== false) {
    // JPEG: FF D8 FF
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { ok: true, kind: "image", mime: "image/jpeg", ext: ".jpg" };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { ok: true, kind: "image", mime: "image/png", ext: ".png" };
    }

    // WEBP: "RIFF" + 4 bytes + "WEBP"
    if (
      buffer.length >= 12 &&
      startsWithAscii(buffer, 0, "RIFF") &&
      startsWithAscii(buffer, 8, "WEBP")
    ) {
      return { ok: true, kind: "image", mime: "image/webp", ext: ".webp" };
    }

    // GIF: "GIF87a" or "GIF89a"
    if (
      buffer.length >= 6 &&
      (startsWithAscii(buffer, 0, "GIF87a") || startsWithAscii(buffer, 0, "GIF89a"))
    ) {
      return { ok: true, kind: "image", mime: "image/gif", ext: ".gif" };
    }
  }

  return {
    ok: false,
    error: "Signature de fichier invalide. Seuls les fichiers PDF, JPG, PNG, WEBP et GIF authentiques sont acceptés.",
  };
}
