"use server";

import { prisma } from "@/lib/prisma";
import {
  getCurrentAdminPermissions,
  revalidateDocumentCaches,
  verifyDocumentScope,
} from "@/lib/adminPermissions";

export type FlagActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

/**
 * Public Server Action: Allows any user/student searching or viewing documents
 * to submit a remark with a reason (e.g., wrong faculty/subject, missing file, bad content).
 */
export async function submitPublicRemark(input: {
  documentId?: string | null;
  reason: string;
  searchContext?: string | null;
}): Promise<FlagActionResult> {
  try {
    const trimmedReason = (input.reason || "").trim();
    if (trimmedReason.length < 3) {
      return {
        success: false,
        error: "Veuillez écrire votre remarque ou le motif (minimum 3 caractères).",
      };
    }

    const boundedReason = trimmedReason.slice(0, 600);
    const boundedContext = input.searchContext
      ? input.searchContext.trim().slice(0, 240)
      : null;
    const documentId = input.documentId?.trim() || null;

    if (documentId) {
      const exists = await prisma.document.findUnique({
        where: { id: documentId },
        select: { id: true },
      });
      if (!exists) {
        return {
          success: false,
          error: "Document introuvable.",
        };
      }
    }

    await prisma.documentRemark.create({
      data: {
        documentId,
        reason: boundedReason,
        searchContext: boundedContext,
        source: "PUBLIC",
        authorLabel: "Étudiant / Visiteur",
      },
    });

    if (documentId) {
      await prisma.document.update({
        where: { id: documentId },
        data: {
          remarkReason: boundedReason,
          remarkBy: "Visiteur (Signalement)",
          remarkAt: new Date(),
        },
        select: { id: true },
      });
    }

    revalidateDocumentCaches(documentId || undefined);

    return {
      success: true,
      message: "Merci ! Votre remarque a été transmise à l'administrateur.",
    };
  } catch (error) {
    console.error("Erreur submitPublicRemark:", error);
    return {
      success: false,
      error: "Impossible d'envoyer votre remarque pour le moment.",
    };
  }
}

/**
 * Allows a Moderator (with canFlag) or Super Admin to attach a deletion remark/flag
 * for review by the Super Admin without immediately deleting the document.
 */
export async function flagDocumentForDeletion(
  documentId: string,
  reason: string
): Promise<FlagActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms) {
      return {
        success: false,
        error: "Unauthorized: Vous devez être connecté pour signaler un document.",
      };
    }

    if (perms.role !== "SUPER_ADMIN" && !perms.canFlag) {
      return {
        success: false,
        error: "Accès refusé : Votre compte n'a pas l'autorisation d'envoyer des signalements.",
      };
    }

    if (!documentId) {
      return { success: false, error: "L'identifiant du document est requis." };
    }

    const trimmedReason = (reason || "").trim();
    if (trimmedReason.length < 3) {
      return {
        success: false,
        error: "Veuillez écrire la remarque ou le motif de suppression suggéré (min. 3 caractères).",
      };
    }

    const scopeCheck = await verifyDocumentScope(perms, documentId);
    if (!scopeCheck.ok) {
      return { success: false, error: scopeCheck.error };
    }

    const boundedReason = trimmedReason.slice(0, 600);

    await prisma.documentRemark.create({
      data: {
        documentId,
        reason: boundedReason,
        source: perms.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "MODERATOR",
        authorLabel: perms.username,
      },
    });

    await prisma.document.update({
      where: { id: documentId },
      data: {
        remarkReason: boundedReason,
        remarkBy: perms.username,
        remarkAt: new Date(),
      },
      select: { id: true },
    });

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      message: `Remarque transmise au Super Admin pour "${scopeCheck.document.title}".`,
    };
  } catch (error) {
    console.error("Erreur flagDocumentForDeletion:", error);
    return {
      success: false,
      error: "Erreur lors de l'envoi du signalement au Super Admin.",
    };
  }
}

/**
 * Allows SUPER_ADMIN to clear a document's remark without deleting the document.
 */
export async function dismissDocumentFlag(
  documentId: string
): Promise<FlagActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || perms.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Unauthorized: Seul le Super Admin peut lever un signalement.",
      };
    }

    await prisma.documentRemark.updateMany({
      where: { documentId, resolved: false },
      data: { resolved: true },
    });

    await prisma.document.update({
      where: { id: documentId },
      data: {
        remarkReason: null,
        remarkBy: null,
        remarkAt: null,
      },
      select: { id: true },
    });

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      message: "Signalement archivé (document conservé).",
    };
  } catch (error) {
    console.error("Erreur dismissDocumentFlag:", error);
    return {
      success: false,
      error: "Erreur lors de la suppression de la remarque.",
    };
  }
}

/**
 * Allows SUPER_ADMIN to mark an individual public/search remark row as resolved.
 */
export async function resolveRemarkById(
  remarkId: string
): Promise<FlagActionResult> {
  try {
    const perms = await getCurrentAdminPermissions();
    if (!perms || perms.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Unauthorized: Seul le Super Admin peut traiter une remarque.",
      };
    }

    const updated = await prisma.documentRemark.update({
      where: { id: remarkId },
      data: { resolved: true },
      select: { documentId: true },
    });

    if (updated.documentId) {
      const remaining = await prisma.documentRemark.count({
        where: { documentId: updated.documentId, resolved: false },
      });
      if (remaining === 0) {
        await prisma.document.update({
          where: { id: updated.documentId },
          data: {
            remarkReason: null,
            remarkBy: null,
            remarkAt: null,
          },
          select: { id: true },
        });
      }
      revalidateDocumentCaches(updated.documentId);
    } else {
      revalidateDocumentCaches();
    }

    return { success: true, message: "Remarque marquée comme traitée." };
  } catch (error) {
    console.error("Erreur resolveRemarkById:", error);
    return {
      success: false,
      error: "Erreur lors de la mise à jour de la remarque.",
    };
  }
}
