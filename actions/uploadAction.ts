"use server";

import type { DocStatus, DocType } from "@prisma/client";
import {
  isCanonicalDocType,
  isProfessorAllowedDocType,
  isStudentAllowedDocType,
} from "@/lib/docTypes";
import { randomHex } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getClientRequestMeta, logSecurityEvent } from "@/lib/securityAudit";
import {
  getCurrentUser,
  revalidateDocumentCaches,
} from "@/lib/sessionPermissions";
import {
  destroyStorageAsset,
  verifyUploadedPdfObject,
} from "@/lib/storageServer";
import {
  isAllowedStorageUrl,
  sanitizeTextInput,
  validateAcademicSelection,
} from "@/lib/validation";

export type UploadActionResult = {
  success: boolean;
  message?: string;
  error?: string;
  document?: {
    id: string;
    title: string;
    fileUrl: string;
    type: string;
    status: string;
  };
};

export interface CompleteUploadInput {
  title: string;
  docType: string;
  facultyId: string;
  filiereId: string;
  semesterId: string;
  moduleName: string;
  fileUrl: string;
  fileKey: string;
  fileSizeBytes?: number;
  fileHash?: string;
}

/**
 * Completes a direct-to-object-storage PDF upload by verifying RBAC rules,
 * academic hierarchy (`LICENCE` core scope), real `%PDF-` bytes & size limit via HTTP Range,
 * and persisting indexed metadata in PostgreSQL.
 */
export async function completeDocumentSubmission(
  input: CompleteUploadInput
): Promise<UploadActionResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return {
        success: false,
        error: "يجب تسجيل الدخول أولاً لإرسال الوثيقة.",
      };
    }

    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "complete-upload",
      identifier: `${user.id}:${meta.ipHash}`,
      maxRequests: 20,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return {
        success: false,
        error: "محاولات رفع متكررة. يرجى الانتظار بضع دقائق.",
      };
    }

    const cleanTitle = sanitizeTextInput(input.title, 200);
    const cleanType = sanitizeTextInput(input.docType, 24).toUpperCase();
    const cleanUrl = sanitizeTextInput(input.fileUrl, 1024);
    const cleanKey = sanitizeTextInput(input.fileKey, 256);
    const cleanHash = /^[a-f0-9]{64}$/i.test(input.fileHash?.trim() || "")
      ? input.fileHash!.trim().toLowerCase()
      : null;

    if (cleanTitle.length < 3) {
      return {
        success: false,
        error: "عنوان الوثيقة يجب أن يتكون من 3 أحرف على الأقل.",
      };
    }

    if (!isCanonicalDocType(cleanType)) {
      return { success: false, error: "نوع الوثيقة غير صالح." };
    }

    // Strict RBAC publishing enforcement
    let initialStatus: DocStatus = "PENDING";

    if (user.role === "STUDENT") {
      if (!user.studentTermsAcceptedAt) {
        return {
          success: false,
          error: "يجب الموافقة على شروط الاستخدام للطلبة أولاً.",
        };
      }
      if (!isStudentAllowedDocType(cleanType)) {
        await logSecurityEvent({
          eventType: "ACCESS_DENIED",
          severity: "WARN",
          actorId: user.id,
          actorLabel: user.email,
          details: `Student blocked from submitting disallowed docType=${cleanType}`,
        });
        return {
          success: false,
          error: "غير مسموح للطلبة بنشر هذا النوع. الملخصات (Résumés) فقط مسموح بها.",
        };
      }
      initialStatus = "PENDING";
    } else if (user.role === "PROFESSOR") {
      if (!user.professorRulesAcceptedAt) {
        return {
          success: false,
          error: "يجب قبول نافذة قوانين الأستاذ قبل النشر المباشر.",
        };
      }
      if (!isProfessorAllowedDocType(cleanType)) {
        return {
          success: false,
          error:
            "الأساتذة ينشرون المواد البيداغوجية التالية فقط: Cours, TD, TP, Exercices, Examens.",
        };
      }
      // Professors publish directly live to the catalog without Admin queue wait
      initialStatus = "APPROVED";
    } else {
      // Admin direct publish
      initialStatus = "APPROVED";
    }

    const academic = validateAcademicSelection({
      facultyId: sanitizeTextInput(input.facultyId, 32),
      filiereId: sanitizeTextInput(input.filiereId, 64),
      semesterId: sanitizeTextInput(input.semesterId, 16),
      moduleName: sanitizeTextInput(input.moduleName, 160),
      degreeLevel: "LICENCE",
    });
    if (!academic.ok) {
      return { success: false, error: academic.error };
    }

    if (!isAllowedStorageUrl(cleanUrl) || (cleanKey && !cleanUrl.includes(cleanKey.split("/").pop() || ""))) {
      return {
        success: false,
        error: "رابط الملف المرفوع غير مطابق لنطاق التخزين المعتمد.",
      };
    }

    // Verify uploaded object exists in storage, is a valid `%PDF-` file, and is <= 25 MiB
    const objectCheck = await verifyUploadedPdfObject(cleanUrl);
    if (!objectCheck.ok) {
      await destroyStorageAsset(cleanUrl, cleanKey);
      return { success: false, error: objectCheck.error };
    }

    if (cleanHash) {
      const duplicate = await prisma.document.findFirst({
        where: {
          fileHash: cleanHash,
          status: { in: ["APPROVED", "PENDING"] },
        },
        select: { id: true, title: true },
      });
      if (duplicate) {
        await destroyStorageAsset(cleanUrl, cleanKey);
        return {
          success: false,
          error: `هذا الملف منشور أو قيد المراجعة مسبقاً تحت عنوان: "${duplicate.title}".`,
        };
      }
    }

    // Resolve normalized Faculty -> Department -> Subject records
    let dbFaculty = await prisma.faculty.findFirst({
      where: { acronym: academic.facultyId },
      select: { id: true },
    });
    if (!dbFaculty) {
      dbFaculty = await prisma.faculty.create({
        data: { name: academic.facultyName, acronym: academic.facultyId },
        select: { id: true },
      });
    }

    let dbDepartment = await prisma.department.findFirst({
      where: { facultyId: dbFaculty.id, name: academic.filiereName },
      select: { id: true },
    });
    if (!dbDepartment) {
      dbDepartment = await prisma.department.create({
        data: {
          name: academic.filiereName,
          degreeLevel: "LICENCE",
          facultyId: dbFaculty.id,
        },
        select: { id: true },
      });
    }

    let dbSubject = await prisma.subject.findFirst({
      where: {
        departmentId: dbDepartment.id,
        semester: academic.semesterNumber,
        name: academic.moduleName,
      },
      select: { id: true },
    });
    if (!dbSubject) {
      dbSubject = await prisma.subject.create({
        data: {
          name: academic.moduleName,
          semester: academic.semesterNumber,
          departmentId: dbDepartment.id,
        },
        select: { id: true },
      });
    }

    const verifiedSize =
      objectCheck.sizeBytes ??
      (Number.isFinite(input.fileSizeBytes) ? Number(input.fileSizeBytes) : null);

    const created = await prisma.document.create({
      data: {
        title: cleanTitle,
        type: cleanType as DocType,
        degreeLevel: "LICENCE",
        faculty: academic.facultyId,
        filiere: academic.filiereName,
        semester: academic.semesterNumber,
        module: academic.moduleName,
        fileUrl: cleanUrl,
        fileKey: cleanKey || null,
        fileSizeBytes: verifiedSize,
        fileHash: cleanHash,
        status: initialStatus,
        subjectId: dbSubject.id,
        authorId: user.id,
        authorName: user.name,
      },
      select: {
        id: true,
        title: true,
        fileUrl: true,
        type: true,
        status: true,
      },
    });

    await logSecurityEvent({
      eventType:
        initialStatus === "APPROVED"
          ? "PROFESSOR_PUBLISHED_DOC"
          : "STUDENT_SUBMITTED_SUMMARY",
      severity: "INFO",
      actorId: user.id,
      actorLabel: user.email,
      targetId: created.id,
      details: `${user.role} uploaded ${created.type} (${created.status}) in ${academic.facultyId}`,
    });

    revalidateDocumentCaches(created.id);

    return {
      success: true,
      message:
        initialStatus === "APPROVED"
          ? "تم نشر الوثيقة مباشرة في الفهرس الأكاديمي!"
          : "تم إرسال ملخصك بنجاح وهو الآن قيد مراجعة الإدارة قبل النشر.",
      document: {
        id: created.id,
        title: created.title,
        fileUrl: created.fileUrl,
        type: created.type,
        status: created.status,
      },
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`completeDocumentSubmission failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر حفظ بيانات الوثيقة (المرجع: ${errorId}).`,
    };
  }
}
