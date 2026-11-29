"use server";

import { prisma } from "@/lib/prisma";
import {
  getCurrentAdminPermissions,
  revalidateDocumentCaches,
  verifyDocumentScope,
} from "@/lib/adminPermissions";
import { destroyCloudinaryAsset } from "@/lib/cloudinaryServer";

export type DeleteActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

/**
 * Server Action: Deletes a document from Cloudinary and PostgreSQL, saving an audit log.
 * Requires SUPER_ADMIN or MODERATOR with canDelete + faculty access (moderators must supply a reason).
 */
export async function deleteDocument(
  id: string,
  cloudinaryUrl: string,
  reason?: string
): Promise<DeleteActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms) {
      return {
        success: false,
        error: "Unauthorized: Vous devez être connecté pour supprimer un document.",
      };
    }

    if (!perms.canDelete) {
      return {
        success: false,
        error:
          "Accès refusé : Votre compte n'est pas autorisé à supprimer directement des documents. Utilisez l'option de signalement/remarque.",
      };
    }

    if (!id) {
      return { success: false, error: "L'identifiant du document est requis." };
    }

    const trimmedReason = (reason || "").trim();
    if (perms.role === "MODERATOR" && trimmedReason.length < 3) {
      return {
        success: false,
        error: "Veuillez préciser la raison de la suppression (au moins 3 caractères).",
      };
    }

    const scopeCheck = await verifyDocumentScope(perms, id);
    if (!scopeCheck.ok) {
      return { success: false, error: scopeCheck.error };
    }

    const targetUrl = scopeCheck.document.fileUrl || cloudinaryUrl;
    await destroyCloudinaryAsset(targetUrl);

    await prisma.document.delete({
      where: { id },
      select: { id: true },
    });

    await prisma.deletionLog.create({
      data: {
        documentId: id,
        title: scopeCheck.document.title,
        faculty: scopeCheck.document.facultyAcronym,
        authorName: scopeCheck.document.authorName,
        reason: (trimmedReason || "Suppression par l'administrateur").slice(0, 600),
        deletedBy: perms.username,
        deletedByRole: perms.role,
      },
    });

    revalidateDocumentCaches(id);

    return {
      success: true,
      message: "Document supprimé avec succès.",
    };
  } catch (error) {
    console.error("Erreur deleteDocument Server Action:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Une erreur est survenue lors de la suppression du document.",
    };
  }
}
