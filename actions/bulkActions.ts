"use server";

import { prisma } from "@/lib/prisma";
import {
  buildFacultyScopeWhere,
  getCurrentAdminPermissions,
  revalidateDocumentCaches,
} from "@/lib/adminPermissions";
import { destroyCloudinaryAsset } from "@/lib/cloudinaryServer";

export type BulkActionResult = {
  success: boolean;
  count?: number;
  message?: string;
  error?: string;
};

/**
 * Bulk approve multiple documents within the admin's permitted faculty scope.
 */
export async function bulkApproveDocuments(
  documentIds: string[]
): Promise<BulkActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || !perms.canApprove) {
      return {
        success: false,
        error: "Accès refusé : Vous n'êtes pas autorisé à approuver en masse.",
      };
    }

    if (!Array.isArray(documentIds) || documentIds.length === 0) {
      return { success: false, error: "Aucun document sélectionné." };
    }

    const scopeWhere = buildFacultyScopeWhere(perms);
    const statusFilter =
      perms.role === "MODERATOR" ? [{ status: "PENDING" as const }] : [];
    const result = await prisma.document.updateMany({
      where: {
        AND: [{ id: { in: documentIds } }, scopeWhere, ...statusFilter],
      },
      data: {
        status: "APPROVED",
        rejectionReason: null,
        rejectedBy: null,
        remarkReason: null,
        remarkBy: null,
        remarkAt: null,
      },
    });

    revalidateDocumentCaches();

    return {
      success: true,
      count: result.count,
      message: `${result.count} document(s) approuvé(s) avec succès.`,
    };
  } catch (error) {
    console.error("Erreur bulkApproveDocuments:", error);
    return {
      success: false,
      error: "Une erreur est survenue lors de l'approbation groupée.",
    };
  }
}

/**
 * Bulk reject multiple documents with a mandatory rejection reason.
 */
export async function bulkRejectDocuments(
  documentIds: string[],
  reason: string
): Promise<BulkActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || !perms.canReject) {
      return {
        success: false,
        error: "Accès refusé : Vous n'êtes pas autorisé à rejeter en masse.",
      };
    }

    if (!Array.isArray(documentIds) || documentIds.length === 0) {
      return { success: false, error: "Aucun document sélectionné." };
    }

    const trimmedReason = (reason || "").trim();
    if (trimmedReason.length < 3) {
      return {
        success: false,
        error: "Veuillez saisir un motif de rejet (minimum 3 caractères).",
      };
    }

    const scopeWhere = buildFacultyScopeWhere(perms);
    const statusFilter =
      perms.role === "MODERATOR" ? [{ status: "PENDING" as const }] : [];
    const result = await prisma.document.updateMany({
      where: {
        AND: [{ id: { in: documentIds } }, scopeWhere, ...statusFilter],
      },
      data: {
        status: "REJECTED",
        rejectionReason: trimmedReason.slice(0, 600),
        rejectedBy: perms.username,
        remarkReason: null,
        remarkBy: null,
        remarkAt: null,
      },
    });

    revalidateDocumentCaches();

    return {
      success: true,
      count: result.count,
      message: `${result.count} document(s) rejeté(s).`,
    };
  } catch (error) {
    console.error("Erreur bulkRejectDocuments:", error);
    return {
      success: false,
      error: "Une erreur est survenue lors du rejet groupé.",
    };
  }
}

/**
 * Bulk delete multiple documents from Cloudinary and DB within allowed faculties.
 */
export async function bulkDeleteDocuments(
  items: { id: string; fileUrl: string }[],
  reason?: string
): Promise<BulkActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || !perms.canDelete) {
      return {
        success: false,
        error: "Accès refusé : Votre compte n'est pas autorisé à supprimer des documents.",
      };
    }

    if (!Array.isArray(items) || items.length === 0) {
      return {
        success: false,
        error: "Aucun document sélectionné pour la suppression.",
      };
    }

    const trimmedReason = (reason || "").trim();
    if (perms.role === "MODERATOR" && trimmedReason.length < 3) {
      return {
        success: false,
        error: "Veuillez indiquer la raison de la suppression (minimum 3 caractères).",
      };
    }

    const requestedIds = items.map((i) => i.id);
    const scopeWhere = buildFacultyScopeWhere(perms);
    const statusFilter =
      perms.role === "MODERATOR" ? [{ status: "PENDING" as const }] : [];

    // Restrict deletion strictly to documents inside the caller's allowed faculties
    const authorizedDocs = await prisma.document.findMany({
      where: {
        AND: [{ id: { in: requestedIds } }, scopeWhere, ...statusFilter],
      },
      select: {
        id: true,
        title: true,
        fileUrl: true,
        authorName: true,
        subject: {
          select: {
            department: {
              select: {
                faculty: { select: { acronym: true } },
              },
            },
          },
        },
      },
    });

    if (authorizedDocs.length === 0) {
      return {
        success: false,
        error: "Aucun document autorisé trouvé dans votre sélection.",
      };
    }

    await Promise.allSettled(
      authorizedDocs.map((doc) => destroyCloudinaryAsset(doc.fileUrl))
    );

    const authorizedIds = authorizedDocs.map((d) => d.id);
    const dbResult = await prisma.document.deleteMany({
      where: {
        id: { in: authorizedIds },
      },
    });

    const finalReason = (trimmedReason || "Suppression groupée par l'administrateur").slice(0, 600);
    await prisma.deletionLog.createMany({
      data: authorizedDocs.map((doc) => ({
        documentId: doc.id,
        title: doc.title,
        faculty: doc.subject?.department?.faculty?.acronym || null,
        authorName: doc.authorName,
        reason: finalReason,
        deletedBy: perms.username,
        deletedByRole: perms.role,
      })),
    });

    revalidateDocumentCaches();

    return {
      success: true,
      count: dbResult.count,
      message: `${dbResult.count} document(s) supprimé(s) définitivement.`,
    };
  } catch (error) {
    console.error("Erreur bulkDeleteDocuments:", error);
    return {
      success: false,
      error: "Une erreur est survenue lors de la suppression groupée.",
    };
  }
}
