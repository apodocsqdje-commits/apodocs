"use server";

import { prisma } from "@/lib/prisma";
import {
  getCurrentAdminPermissions,
  revalidateDocumentCaches,
  verifyDocumentScope,
} from "@/lib/adminPermissions";

export type ApproveActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

/**
 * Server Action: Approves a pending/rejected document.
 * Requires SUPER_ADMIN or MODERATOR with canApprove + faculty access.
 */
export async function approveDocument(
  documentId: string
): Promise<ApproveActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms) {
      return {
        success: false,
        error: "Unauthorized: Vous devez être connecté pour approuver un document.",
      };
    }

    if (!perms.canApprove) {
      return {
        success: false,
        error: "Accès refusé : Votre compte n'a pas la permission d'approuver des documents.",
      };
    }

    if (!documentId) {
      return {
        success: false,
        error: "L'identifiant du document est requis.",
      };
    }

    const scopeCheck = await verifyDocumentScope(perms, documentId);
    if (!scopeCheck.ok) {
      return { success: false, error: scopeCheck.error };
    }

    const updatedDoc = await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "APPROVED",
        rejectionReason: null,
        rejectedBy: null,
        remarkReason: null,
        remarkBy: null,
        remarkAt: null,
      },
      select: { id: true, title: true },
    });

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      message: `Le document "${updatedDoc.title}" a été approuvé avec succès.`,
    };
  } catch (error) {
    console.error("Erreur approveDocument Server Action:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de l'approbation du document.",
    };
  }
}
