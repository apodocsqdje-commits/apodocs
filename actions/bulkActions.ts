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

export type BulkActionResult = {
  success: boolean;
  count?: number;
  message?: string;
  error?: string;
};

const MAX_BULK_ITEMS = 100;

export async function bulkApproveDocuments(
  documentIds: string[]
): Promise<BulkActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }

    const validIds = Array.isArray(documentIds)
      ? Array.from(new Set(documentIds.filter(isValidEntityId))).slice(0, MAX_BULK_ITEMS)
      : [];
    if (validIds.length === 0) {
      return { success: false, error: "لم يتم اختيار أي وثيقة صالحة." };
    }

    const result = await prisma.document.updateMany({
      where: { id: { in: validIds } },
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

    await logSecurityEvent({
      eventType: "BULK_APPROVED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      details: `Bulk approved ${result.count} document(s)`,
    });

    revalidateDocumentCaches();
    return {
      success: true,
      count: result.count,
      message: `تم اعتماد ${result.count} وثيقة بنجاح.`,
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`bulkApproveDocuments failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر الاعتماد الجماعي (المرجع: ${errorId}).`,
    };
  }
}

export async function bulkRejectDocuments(
  documentIds: string[],
  reason: string
): Promise<BulkActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }

    const validIds = Array.isArray(documentIds)
      ? Array.from(new Set(documentIds.filter(isValidEntityId))).slice(0, MAX_BULK_ITEMS)
      : [];
    if (validIds.length === 0) {
      return { success: false, error: "لم يتم اختيار أي وثيقة صالحة." };
    }

    const trimmedReason = sanitizeTextInput(reason, 600, { allowNewlines: true });
    if (trimmedReason.length < 3) {
      return { success: false, error: "يرجى كتابة سبب الرفض (3 أحرف على الأقل)." };
    }

    const result = await prisma.document.updateMany({
      where: { id: { in: validIds } },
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

    await logSecurityEvent({
      eventType: "BULK_REJECTED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      details: `Bulk rejected ${result.count} document(s)`,
    });

    revalidateDocumentCaches();
    return {
      success: true,
      count: result.count,
      message: `تم رفض ${result.count} وثيقة.`,
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`bulkRejectDocuments failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر الرفض الجماعي (المرجع: ${errorId}).`,
    };
  }
}

export async function bulkDeleteDocuments(
  items: { id: string; fileUrl?: string }[],
  reason?: string
): Promise<BulkActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }

    const validIds = Array.isArray(items)
      ? Array.from(new Set(items.map((i) => i?.id).filter(isValidEntityId))).slice(
          0,
          MAX_BULK_ITEMS
        )
      : [];
    if (validIds.length === 0) {
      return { success: false, error: "لم يتم اختيار أي وثيقة صالحة للحذف." };
    }

    const targetDocs = await prisma.document.findMany({
      where: { id: { in: validIds } },
      select: {
        id: true,
        title: true,
        faculty: true,
        authorName: true,
        fileUrl: true,
        fileKey: true,
      },
    });

    if (targetDocs.length === 0) {
      return { success: false, error: "الوثائق المحددة غير موجودة." };
    }

    const cleanReason =
      sanitizeTextInput(reason, 600, { allowNewlines: true }) ||
      "حذف جماعي من لوحة الإدارة.";

    await prisma.document.deleteMany({
      where: { id: { in: targetDocs.map((d) => d.id) } },
    });

    await prisma.deletionLog
      .createMany({
        data: targetDocs.map((doc) => ({
          documentId: doc.id,
          title: doc.title,
          faculty: doc.faculty || "Nador",
          authorName: doc.authorName || null,
          reason: cleanReason,
          deletedBy: admin.email,
          deletedByRole: admin.role,
        })),
      })
      .catch(() => {});

    await Promise.allSettled(
      targetDocs.map((doc) => destroyStorageAsset(doc.fileUrl, doc.fileKey))
    );

    await logSecurityEvent({
      eventType: "BULK_DELETED",
      severity: "WARN",
      actorId: admin.id,
      actorLabel: admin.email,
      details: `Bulk deleted ${targetDocs.length} document(s)`,
    });

    revalidateDocumentCaches();
    return {
      success: true,
      count: targetDocs.length,
      message: `تم حذف ${targetDocs.length} وثيقة بنجاح.`,
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`bulkDeleteDocuments failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر الحذف الجماعي (المرجع: ${errorId}).`,
    };
  }
}
