"use server";

import { prisma } from "@/lib/prisma";
import { randomHex } from "@/lib/crypto";
import { logSecurityEvent } from "@/lib/securityAudit";
import {
  requireAdminUser,
  revalidateDocumentCaches,
} from "@/lib/sessionPermissions";
import { isValidEntityId, sanitizeTextInput } from "@/lib/validation";

export type RejectActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function rejectDocument(
  documentId: string,
  reason: string
): Promise<RejectActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      await logSecurityEvent({
        eventType: "ACCESS_DENIED",
        severity: "WARN",
        targetId: documentId,
        details: "Unauthorized rejectDocument attempt",
      });
      return {
        success: false,
        error: "غير مصرح: هذه العملية مخصصة للمدير فقط.",
      };
    }

    if (!isValidEntityId(documentId)) {
      return { success: false, error: "معرّف الوثيقة غير صالح." };
    }

    const trimmedReason = sanitizeTextInput(reason, 600, { allowNewlines: true });
    if (trimmedReason.length < 3) {
      return {
        success: false,
        error: "يرجى تحديد سبب الرفض (3 أحرف على الأقل).",
      };
    }

    const updated = await prisma.document.updateMany({
      where: { id: documentId },
      data: {
        status: "REJECTED",
        rejectionReason: trimmedReason,
        rejectedBy: admin.name,
        moderatedById: admin.id,
        moderatedAt: new Date(),
        remarkReason: null,
        remarkBy: null,
        remarkAt: null,
      },
    });

    if (updated.count === 0) {
      return { success: false, error: "الوثيقة غير موجودة." };
    }

    await logSecurityEvent({
      eventType: "DOCUMENT_REJECTED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: documentId,
      details: `Rejected document: ${trimmedReason.slice(0, 120)}`,
    });

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      message: "تم رفض الوثيقة وتسجيل السبب لصاحب الحساب.",
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`rejectDocument failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر رفض الوثيقة (المرجع: ${errorId}).`,
    };
  }
}
