"use server";

import { prisma } from "@/lib/prisma";
import { randomHex } from "@/lib/crypto";
import { logSecurityEvent } from "@/lib/securityAudit";
import {
  requireAdminUser,
  revalidateDocumentCaches,
} from "@/lib/sessionPermissions";
import { destroyStorageAsset } from "@/lib/storageServer";
import { isValidEntityId, sanitizeTextInput } from "@/lib/validation";

export type DeleteActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function deleteDocument(
  id: string,
  _unusedClientUrl?: string,
  reason?: string
): Promise<DeleteActionResult> {
  void _unusedClientUrl;
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      await logSecurityEvent({
        eventType: "ACCESS_DENIED",
        severity: "WARN",
        targetId: id,
        details: "Unauthorized deleteDocument attempt",
      });
      return {
        success: false,
        error: "غير مصرح: الحذف متاح للمدير فقط.",
      };
    }

    if (!isValidEntityId(id)) {
      return { success: false, error: "معرّف الوثيقة غير صالح." };
    }

    const doc = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        faculty: true,
        authorName: true,
        fileUrl: true,
        fileKey: true,
      },
    });
    if (!doc) {
      return { success: false, error: "الوثيقة غير موجودة." };
    }

    const trimmedReason = sanitizeTextInput(reason, 600, { allowNewlines: true });

    const deleted = await prisma.document.deleteMany({
      where: { id },
    });
    if (deleted.count === 0) {
      return { success: false, error: "الوثيقة حُذفت مسبقاً." };
    }

    await prisma.deletionLog
      .create({
        data: {
          documentId: doc.id,
          title: doc.title,
          faculty: doc.faculty || "Nador",
          authorName: doc.authorName || null,
          reason: trimmedReason || "حذف إداري من لوحة التحكم.",
          deletedBy: admin.email,
          deletedByRole: admin.role,
        },
      })
      .catch(() => {});

    await destroyStorageAsset(doc.fileUrl, doc.fileKey);

    await logSecurityEvent({
      eventType: "DOCUMENT_DELETED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: doc.id,
      details: `Deleted document "${doc.title}"`,
    });

    revalidateDocumentCaches(doc.id);

    return {
      success: true,
      message: `تم حذف الوثيقة "${doc.title}" بنجاح.`,
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`deleteDocument failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر حذف الوثيقة (المرجع: ${errorId}).`,
    };
  }
}
