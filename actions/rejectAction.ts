"use server";

import { prisma } from "@/lib/prisma";
import {
  getCurrentAdminPermissions,
  revalidateDocumentCaches,
  verifyDocumentScope,
} from "@/lib/adminPermissions";

export type RejectActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

/**
 * Server Action: Rejects a document with a mandatory reason visible to uploader & admins.
 * Requires SUPER_ADMIN or MODERATOR with canReject + faculty access.
 */
export async function rejectDocument(
  documentId: string,
  reason: string
): Promise<RejectActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms) {
      return {
        success: false,
        error: "Unauthorized: Vous devez être connecté pour rejeter un document.",
      };
    }

    if (!perms.canReject) {
      return {
        success: false,
        error: "Accès refusé : Votre compte n'a pas la permission de rejeter des documents.",
      };
    }

    if (!documentId) {
      return {
        success: false,
        error: "L'identifiant du document est requis.",
      };
    }

    const trimmedReason = (reason || "").trim();
    if (trimmedReason.length < 3) {
      return {
        success: false,
        error: "Veuillez saisir un motif de rejet clair (au moins 3 caractères).",
      };
    }

    const scopeCheck = await verifyDocumentScope(perms, documentId);
    if (!scopeCheck.ok) {
      return { success: false, error: scopeCheck.error };
    }

    const updatedDoc = await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "REJECTED",
        rejectionReason: trimmedReason.slice(0, 600),
        rejectedBy: perms.username,
        remarkReason: null,
        remarkBy: null,
        remarkAt: null,
      },
      select: { id: true, title: true },
    });

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      message: `Le document "${updatedDoc.title}" a été rejeté.`,
    };
  } catch (error) {
    console.error("Erreur rejectDocument Server Action:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors du rejet du document.",
    };
  }
}
