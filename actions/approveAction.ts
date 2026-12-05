"use server";

import { prisma } from "@/lib/prisma";
import { randomHex } from "@/lib/crypto";
import { logSecurityEvent } from "@/lib/securityAudit";
import {
  requireAdminUser,
  revalidateDocumentCaches,
} from "@/lib/sessionPermissions";
import { isValidEntityId } from "@/lib/validation";

export type ApproveActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function approveDocument(
  documentId: string
): Promise<ApproveActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      await logSecurityEvent({
        eventType: "ACCESS_DENIED",
        severity: "WARN",
        targetId: documentId,
        details: "Unauthorized approveDocument attempt",
      });
      return {
        success: false,
        error: "غير مصرح: هذه العملية مخصصة للمدير فقط.",
      };
    }

    if (!isValidEntityId(documentId)) {
      return { success: false, error: "معرّف الوثيقة غير صالح." };
    }

    const updated = await prisma.document.updateMany({
      where: { id: documentId },
      data: {
        status: "APPROVED",
        rejectionReason: null,
        rejectedBy: null,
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
      eventType: "DOCUMENT_APPROVED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: documentId,
      details: "Admin approved student/submitted document",
    });

    revalidateDocumentCaches(documentId);

    return {
      success: true,
      message: "تم اعتماد ونشر الوثيقة في الفهرس العام.",
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`approveDocument failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر اعتماد الوثيقة (المرجع: ${errorId}).`,
    };
  }
}
