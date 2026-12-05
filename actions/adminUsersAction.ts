"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { ALLOWED_FACULTY_ACRONYMS } from "@/lib/appConfig";
import { revokeAllUserSessions } from "@/lib/auth";
import { hashPassword, randomHex } from "@/lib/crypto";
import { validatePasswordPolicy } from "@/lib/passwordPolicy";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logSecurityEvent } from "@/lib/securityAudit";
import { requireAdminUser } from "@/lib/sessionPermissions";
import {
  isValidEmail,
  isValidEntityId,
  isValidUsername,
  sanitizeTextInput,
} from "@/lib/validation";

export type AdminUserActionResult = {
  success: boolean;
  message?: string;
  error?: string;
  temporaryPassword?: string;
  targetEmail?: string;
  targetName?: string;
  targetIdentifier?: string | null;
};

function generateStrongTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const segment = (len: number) =>
    Array.from({ length: len }, () => alphabet[crypto.randomInt(alphabet.length)]).join("");
  return `Apo-${segment(4)}-${segment(4)}-${segment(4)}`;
}

/**
 * Admin Action: Provision a new Professor account.
 * Hashes password with PBKDF2-SHA512 (never stored in plaintext) and returns the
 * initial credential ONCE so the Admin can hand it directly to the Professor.
 */
export async function createProfessorAction(
  prevState: AdminUserActionResult | null,
  formData: FormData
): Promise<AdminUserActionResult> {
  void prevState;
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح: هذه العملية متاحة للمدير فقط." };
    }

    const rl = await consumeRateLimit({
      scope: "admin-users-mgmt",
      identifier: admin.id,
      maxRequests: 30,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return { success: false, error: "طلبات كثيرة جداً. يرجى الانتظار قليلاً." };
    }

    const name = sanitizeTextInput(formData.get("name"), 100);
    const email = sanitizeTextInput(formData.get("email"), 120).toLowerCase();
    const rawIdentifier = sanitizeTextInput(formData.get("identifier"), 64).toLowerCase();
    const facultyAcronym = sanitizeTextInput(formData.get("facultyAcronym"), 16).toUpperCase();
    const departmentInfo = sanitizeTextInput(formData.get("departmentInfo"), 140);
    const suppliedPassword =
      typeof formData.get("password") === "string"
        ? (formData.get("password") as string)
        : "";
    const autoGenerate =
      formData.get("autoGenerate") === "true" || !suppliedPassword.trim();

    if (name.length < 3) {
      return { success: false, error: "الاسم الكامل للأستاذ مطلوب (3 أحرف على الأقل)." };
    }
    if (!isValidEmail(email)) {
      return { success: false, error: "البريد الإلكتروني للأستاذ غير صالح." };
    }
    if (rawIdentifier && !isValidUsername(rawIdentifier)) {
      return {
        success: false,
        error: "المعرّف الأكاديمي يجب أن يحتوي على 3 إلى 64 حرفاً/رقماً فقط.",
      };
    }
    if (!(ALLOWED_FACULTY_ACRONYMS as readonly string[]).includes(facultyAcronym)) {
      return {
        success: false,
        error: "يرجى اختيار إحدى الكليات الأربع المعتمدة (FEGN, FLLAN, FSAN, FSJPN).",
      };
    }

    const plainPassword = autoGenerate
      ? generateStrongTemporaryPassword()
      : suppliedPassword;
    const policy = validatePasswordPolicy(plainPassword, email);
    if (!policy.valid) {
      return { success: false, error: policy.errors.join(" ") };
    }

    const conflict = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          ...(rawIdentifier ? [{ identifier: rawIdentifier }] : []),
        ],
      },
      select: { email: true, identifier: true },
    });
    if (conflict) {
      return {
        success: false,
        error:
          conflict.email === email
            ? "البريد الإلكتروني مستعمل مسبقاً."
            : "المعرّف الأكاديمي مستعمل مسبقاً.",
      };
    }

    const created = await prisma.user.create({
      data: {
        name,
        email,
        identifier: rawIdentifier || null,
        role: "PROFESSOR",
        facultyAcronym,
        departmentInfo: departmentInfo || null,
        passwordHash: hashPassword(policy.normalized),
        isActive: true,
        mustChangePassword: true,
        passwordChangedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        identifier: true,
      },
    });

    await logSecurityEvent({
      eventType: "PROFESSOR_CREATED",
      severity: "INFO",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: created.id,
      details: `Created professor account (${created.email}, faculty=${facultyAcronym})`,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/users");

    return {
      success: true,
      message: `تم إنشاء حساب الأستاذ (${created.name}) بنجاح.`,
      temporaryPassword: policy.normalized,
      targetEmail: created.email,
      targetName: created.name,
      targetIdentifier: created.identifier,
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`createProfessorAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر إنشاء حساب الأستاذ (المرجع: ${errorId}).`,
    };
  }
}

/**
 * Admin Action: Reset or update a forgotten Professor or Student password.
 * Stores strictly a one-way PBKDF2-SHA512 hash, marks `mustChangePassword = true`,
 * revokes all active sessions for the user, and displays the new temporary password ONCE.
 */
export async function resetUserPasswordAction(input: {
  userId: string;
  customPassword?: string;
  autoGenerate?: boolean;
}): Promise<AdminUserActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }

    if (!isValidEntityId(input.userId)) {
      return { success: false, error: "معرّف الحساب غير صالح." };
    }

    const target = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, name: true, email: true, identifier: true, role: true },
    });
    if (!target) {
      return { success: false, error: "الحساب غير موجود." };
    }

    const useGenerated =
      Boolean(input.autoGenerate) || !input.customPassword?.trim();
    const newPlain = useGenerated
      ? generateStrongTemporaryPassword()
      : (input.customPassword as string);

    const policy = validatePasswordPolicy(newPlain, target.email);
    if (!policy.valid) {
      return { success: false, error: policy.errors.join(" ") };
    }

    await prisma.user.update({
      where: { id: target.id },
      data: {
        passwordHash: hashPassword(policy.normalized),
        mustChangePassword: target.id !== admin.id,
        passwordChangedAt: new Date(),
      },
    });

    await revokeAllUserSessions(target.id);

    await logSecurityEvent({
      eventType: "ADMIN_PASSWORD_RESET",
      severity: "WARN",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: target.id,
      details: `Admin reset password for ${target.role} (${target.email}); all active sessions revoked`,
    });

    revalidatePath("/admin/users");

    return {
      success: true,
      message: `تمت إعادة تعيين كلمة مرور ${target.name} بنجاح. يُرجى نسخ كلمة المرور المؤقتة وإرسالها لصاحب الحساب.`,
      temporaryPassword: policy.normalized,
      targetEmail: target.email,
      targetName: target.name,
      targetIdentifier: target.identifier,
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`resetUserPasswordAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر إعادة تعيين كلمة المرور (المرجع: ${errorId}).`,
    };
  }
}

export async function toggleUserActiveAction(input: {
  userId: string;
  isActive: boolean;
}): Promise<AdminUserActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }
    if (!isValidEntityId(input.userId)) {
      return { success: false, error: "معرّف الحساب غير صالح." };
    }
    if (input.userId === admin.id) {
      return { success: false, error: "لا يمكن تعطيل حساب المدير الحالي أثناء الجلسة." };
    }

    const updated = await prisma.user.update({
      where: { id: input.userId },
      data: { isActive: Boolean(input.isActive) },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (!updated.isActive) {
      await revokeAllUserSessions(updated.id);
    }

    await logSecurityEvent({
      eventType: updated.isActive ? "USER_ENABLED" : "USER_SUSPENDED",
      severity: "WARN",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: updated.id,
      details: `${updated.role} (${updated.email}) status -> isActive=${updated.isActive}`,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return {
      success: true,
      message: updated.isActive ? "تم تفعيل الحساب." : "تم تعليق الحساب وسحب جلساته.",
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`toggleUserActiveAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر تحديث حالة الحساب (المرجع: ${errorId}).`,
    };
  }
}

export async function deleteUserAccountAction(
  userId: string
): Promise<AdminUserActionResult> {
  try {
    const admin = await requireAdminUser();
    if (!admin) {
      return { success: false, error: "غير مصرح بهذه العملية." };
    }
    if (!isValidEntityId(userId)) {
      return { success: false, error: "معرّف الحساب غير صالح." };
    }
    if (userId === admin.id) {
      return { success: false, error: "لا يمكن حذف حساب المدير النشط." };
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });
    if (!target) {
      return { success: false, error: "الحساب غير موجود." };
    }
    if (target.role === "ADMIN") {
      return { success: false, error: "حماية النظام: لا يمكن حذف حساب مدير آخر من هنا." };
    }

    await revokeAllUserSessions(target.id);
    await prisma.user.delete({ where: { id: target.id } });

    await logSecurityEvent({
      eventType: "USER_DELETED",
      severity: "WARN",
      actorId: admin.id,
      actorLabel: admin.email,
      targetId: target.id,
      details: `Deleted ${target.role} account (${target.email})`,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/users");
    return { success: true, message: "تم حذف الحساب بنجاح." };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`deleteUserAccountAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر حذف الحساب (المرجع: ${errorId}).`,
    };
  }
}
