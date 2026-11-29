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

    await prisma.document.update({
      where: { id: documentId },
      data: {
        remarkReason: trimmedReason.slice(0, 600),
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
 * Allows SUPER_ADMIN to clear a moderator's remark without deleting the document.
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
