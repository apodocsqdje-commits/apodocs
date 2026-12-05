"use server";

import { prisma } from "@/lib/prisma";
import { randomHex } from "@/lib/crypto";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getClientRequestMeta, logSecurityEvent } from "@/lib/securityAudit";
import {
  requireAdminUser,
  revalidateDocumentCaches,
} from "@/lib/sessionPermissions";
import { isValidEntityId, sanitizeTextInput } from "@/lib/validation";

export type FlagActionResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export async function submitPublicRemark(input: {
  documentId?: string | null;
  reason: string;
  searchContext?: string | null;
}): Promise<FlagActionResult> {
  try {
    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "public-remark",
      identifier: meta.ipHash,
      maxRequests: 10,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return {
        success: false,
        error: "محاولات إرسال كثيرة. يرجى الانتظار بضع دقائق.",
      };
    }

    const boundedReason = sanitizeTextInput(input?.reason, 600, { allowNewlines: true });
    if (boundedReason.length < 3) {
      return {
        success: false,
        error: "يرجى كتابة الملاحظة أو سبب التبليغ (3 أحرف على الأقل).",
      };
    }

    const boundedContext = input?.searchContext
      ? sanitizeTextInput(input.searchContext, 240)
      : null;
    const documentId = input?.documentId ? input.documentId.trim() : null;

    if (documentId) {
      if (!isValidEntityId(documentId)) {
        return { success: false, error: "الوثيقة غير موجودة." };
      }

      const doc = await prisma.document.findFirst({
        where: { id: documentId, status: "APPROVED" },
        select: { id: true, remarkReason: true },
      });
      if (!doc) {
        return { success: false, error: "الوثيقة غير موجودة." };
      }

      await prisma.documentRemark.create({
        data: {
          documentId,
          reason: boundedReason,
          searchContext: boundedContext,
          source: "PUBLIC",
          authorLabel: "طالب / زائر",
        },
      });

      if (!doc.remarkReason) {
        await prisma.document.update({
          where: { id: documentId },
          data: {
            remarkReason: boundedReason,
            remarkBy: "تبليغ زائر",
            remarkAt: new Date(),
          },
          select: { id: true },
        });
      }
      revalidateDocumentCaches(documentId);
    } else {
      await prisma.documentRemark.create({
        data: {
          reason: boundedReason,
          searchContext: boundedContext,
          source: "PUBLIC",
          authorLabel: "طالب / زائر",
        },
      });
      revalidateDocumentCaches();
    }

    return {
      success: true,
      message: "تم إرسال ملاحظتك إلى الإدارة. شكراً لمساهمتك في تحسين المحتوى.",
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`submitPublicRemark failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر إرسال الملاحظة (المرجع: ${errorId}).`,
    };
  }
}

export async function flagDocumentForDeletion(
  documentId: string,
  reason: string
): Promise<FlagActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }
    if (!isValidEntityId(documentId)) {
      return { success: false, error: "معرّف الوثيقة غير صالح." };
    }

    const boundedReason = sanitizeTextInput(reason, 600, { allowNewlines: true });
    if (boundedReason.length < 3) {
      return {
        success: false,
        error: "يرجى إدخال نص الملاحظة (3 أحرف على الأقل).",
      };
    }

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      select: { id: true, title: true },
    });
    if (!doc) {
      return { success: false, error: "الوثيقة غير موجودة." };
    }

    await prisma.documentRemark.create({
      data: {
        documentId,
        reason: boundedReason,
        source: "ADMIN",
        authorLabel: admin.email,
      },
    });

    await prisma.document.update({
      where: { id: documentId },
      data: {
        remarkReason: boundedReason,
        remarkBy: admin.name,
        remarkAt: new Date(),
      },
      select: { id: true },
    });

    revalidateDocumentCaches(documentId);
    return {
      success: true,
      message: `تمت إضافة الملاحظة للوثيقة "${doc.title}".`,
    };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`flagDocumentForDeletion failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر تسجيل الملاحظة (المرجع: ${errorId}).`,
    };
  }
}

export async function dismissDocumentFlag(
  documentId: string
): Promise<FlagActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }
    if (!isValidEntityId(documentId)) {
      return { success: false, error: "معرّف الوثيقة غير صالح." };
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
    return { success: true, message: "تمت أرشفة التنبيه." };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`dismissDocumentFlag failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر إغلاق التنبيه (المرجع: ${errorId}).`,
    };
  }
}

export async function resolveRemarkById(
  remarkId: string
): Promise<FlagActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }
    if (!isValidEntityId(remarkId)) {
      return { success: false, error: "معرّف الملاحظة غير صالح." };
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

    return { success: true, message: "تمت معالجة الملاحظة بنجاح." };
  } catch (error) {
    const errorId = randomHex(4);
    console.error(`resolveRemarkById failed [${errorId}]:`, error);
    return {
      success: false,
      error: `تعذر معالجة الملاحظة (المرجع: ${errorId}).`,
    };
  }
}

export async function recordAdminCsvExportAction(rowCount: number): Promise<void> {
  try {
    const admin = await requireAdminUser();
    if (!admin) return;
    await logSecurityEvent({
      eventType: "DATA_EXPORTED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      details: `Exported CSV catalog (${Math.max(0, Math.min(100000, Math.trunc(rowCount)))} rows)`,
    });
  } catch {
    // Non-blocking audit call
  }
}
