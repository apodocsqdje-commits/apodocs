import { NextRequest, NextResponse } from "next/server";
import {
  isCanonicalDocType,
  isProfessorAllowedDocType,
  isStudentAllowedDocType,
} from "@/lib/docTypes";
import { MAX_UPLOAD_BYTES } from "@/lib/fileValidation";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getClientRequestMeta, logSecurityEvent } from "@/lib/securityAudit";
import { getCurrentUser } from "@/lib/sessionPermissions";
import { createPresignedPdfUploadTicket } from "@/lib/storageServer";
import { sanitizeTextInput, validateAcademicSelection } from "@/lib/validation";

export const dynamic = "force-dynamic";

function jsonNoStore(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return jsonNoStore(
        { error: "يجب تسجيل الدخول أولاً قبل رفع أي وثيقة." },
        401
      );
    }

    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "presign-upload",
      identifier: `${user.id}:${meta.ipHash}`,
      maxRequests: 20,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return jsonNoStore(
        { error: "تم تجاوز الحد المؤقت لطلبات الرفع. يرجى الانتظار بضع دقائق." },
        429
      );
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return jsonNoStore({ error: "طلب غير صالح." }, 400);
    }

    const fileName = sanitizeTextInput(body.fileName, 180);
    const mimeType = sanitizeTextInput(body.mimeType, 80).toLowerCase();
    const fileSizeBytes = Number(body.fileSizeBytes);
    const docType = sanitizeTextInput(body.docType, 24).toUpperCase();
    const facultyId = sanitizeTextInput(body.facultyId, 32);
    const filiereId = sanitizeTextInput(body.filiereId, 64);
    const semesterId = sanitizeTextInput(body.semesterId, 16);
    const moduleName = sanitizeTextInput(body.moduleName, 160);

    // Strictly .pdf only across all roles (images are converted to PDF in browser first)
    if (
      !fileName.toLowerCase().endsWith(".pdf") ||
      (mimeType && mimeType !== "application/pdf")
    ) {
      return jsonNoStore(
        { error: "يُسمح برفع ملفات PDF فقط (يرجى تحويل الصور داخل التطبيق أولاً)." },
        400
      );
    }

    if (
      !Number.isFinite(fileSizeBytes) ||
      fileSizeBytes <= 0 ||
      fileSizeBytes > MAX_UPLOAD_BYTES
    ) {
      return jsonNoStore(
        { error: "حجم ملف PDF يجب أن يكون أكبر من 0 وألا يتجاوز 25 ميغابايت." },
        400
      );
    }

    if (!isCanonicalDocType(docType)) {
      return jsonNoStore({ error: "نوع الوثيقة غير صالح." }, 400);
    }

    // Strict RBAC rules check before signing storage URL
    if (user.role === "STUDENT") {
      if (!user.studentTermsAcceptedAt) {
        return jsonNoStore(
          { error: "يجب الموافقة على شروط الاستخدام للطلبة قبل إرسال الملخص." },
          403
        );
      }
      if (!isStudentAllowedDocType(docType)) {
        await logSecurityEvent({
          eventType: "ACCESS_DENIED",
          severity: "WARN",
          actorId: user.id,
          actorLabel: user.email,
          details: `Student blocked from requesting presign for type=${docType}`,
        });
        return jsonNoStore(
          {
            error:
              "غير مصرح للطلبة بنشر الدروس أو الامتحانات. يُسمح بإرسال الملخصات (Résumés) فقط.",
          },
          403
        );
      }
    } else if (user.role === "PROFESSOR") {
      if (!user.professorRulesAcceptedAt) {
        return jsonNoStore(
          {
            error:
              "يرجى قراءة والموافقة على نافذة قوانين الأستاذ قبل رفع أي ملف بيداغوجي.",
          },
          403
        );
      }
      if (!isProfessorAllowedDocType(docType)) {
        return jsonNoStore(
          {
            error:
              "نشر الأستاذ مخصص لملفات PDF الأكاديمية: Cours, TD, TP, Exercices, Examens.",
          },
          403
        );
      }
    }

    const academic = validateAcademicSelection({
      facultyId,
      filiereId,
      semesterId,
      moduleName,
      degreeLevel: "LICENCE",
    });
    if (!academic.ok) {
      return jsonNoStore({ error: academic.error }, 400);
    }

    const ticket = createPresignedPdfUploadTicket({
      facultyAcronym: academic.facultyId,
      userRole: user.role,
    });

    return jsonNoStore({ ticket }, 200);
  } catch (err) {
    console.error(
      "[uploads/presign] failed:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonNoStore(
      { error: "تعذر تجهيز رابط الرفع المباشر. تحقق من إعدادات التخزين." },
      500
    );
  }
}
