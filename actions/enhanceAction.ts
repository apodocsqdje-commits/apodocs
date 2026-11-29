"use server";

import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  getCurrentAdminPermissions,
  revalidateDocumentCaches,
  verifyDocumentScope,
} from "@/lib/adminPermissions";
import {
  destroyCloudinaryAsset,
  uploadBufferToCloudinary,
} from "@/lib/cloudinaryServer";

export type EnhanceActionResult = {
  success: boolean;
  newFileUrl?: string;
  message?: string;
  error?: string;
};

const MAX_ENHANCED_BYTES = 25 * 1024 * 1024;

/**
 * Replaces a document's file in Cloudinary & PostgreSQL after admin quality enhancement.
 */
export async function replaceDocumentFile(
  formData: FormData
): Promise<EnhanceActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();
    if (!perms) {
      return { success: false, error: "Unauthorized: Session invalide." };
    }

    if (perms.role !== "SUPER_ADMIN" && !perms.canEnhance) {
      return {
        success: false,
        error: "Accès refusé : Votre compte n'a pas la permission d'améliorer les fichiers.",
      };
    }

    const documentId = (formData.get("documentId") as string | null)?.trim();
    const file = formData.get("file") as File | null;

    if (!documentId || !file || file.size === 0) {
      return {
        success: false,
        error: "Document cible et fichier optimisé requis.",
      };
    }

    if (file.size > MAX_ENHANCED_BYTES) {
      return {
        success: false,
        error: "Le fichier amélioré dépasse la limite de 25 Mo.",
      };
    }

    const scopeCheck = await verifyDocumentScope(perms, documentId);
    if (!scopeCheck.ok) {
      return { success: false, error: scopeCheck.error };
    }

    const mime = (file.type || "").toLowerCase();
    const isPdf = mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImage = mime.startsWith("image/");

    if (!isPdf && !isImage) {
      return {
        success: false,
        error: "Format non supporté (PDF ou image requis).",
      };
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");

    const extMatch = /\.([a-zA-Z0-9]+)$/.exec(file.name || "");
    const ext = isPdf ? ".pdf" : extMatch ? `.${extMatch[1].toLowerCase()}` : ".jpg";

    const newUrl = await uploadBufferToCloudinary(buffer, isPdf, ext);
    const oldUrl = scopeCheck.document.fileUrl;

    await prisma.document.update({
      where: { id: documentId },
      data: {
        fileUrl: newUrl,
        fileHash,
      },
      select: { id: true },
    });

    // Clean up old asset after DB update succeeds so Cloudinary space doesn't bloat
    if (oldUrl && oldUrl !== newUrl) {
      await destroyCloudinaryAsset(oldUrl);
    }

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      newFileUrl: newUrl,
      message: "Qualité du document améliorée et enregistrée avec succès.",
    };
  } catch (error) {
    console.error("Erreur replaceDocumentFile:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer la version améliorée du document.",
    };
  }
}
