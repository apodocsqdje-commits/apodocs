"use server";

import { revalidatePath } from "next/cache";
import type { UserRole } from "@prisma/client";
import { ALLOWED_FACULTY_ACRONYMS } from "@/lib/appConfig";
import {
  clearSessionCookie,
  createUserSession,
  getSession,
  revokeOtherUserSessions,
  setSessionCookie,
} from "@/lib/auth";
import {
  dummyPasswordVerify,
  hashPassword,
  randomHex,
  verifyPassword,
} from "@/lib/crypto";
import {
  MAX_PASSWORD_LENGTH,
  validatePasswordPolicy,
} from "@/lib/passwordPolicy";
import { prisma } from "@/lib/prisma";
import {
  checkLoginAttemptAllowed,
  clearLoginFailures,
  consumeRateLimit,
  recordFailedLoginAttempt,
} from "@/lib/rateLimit";
import { getClientRequestMeta, logSecurityEvent } from "@/lib/securityAudit";
import { getCurrentUser } from "@/lib/sessionPermissions";
import {
  isValidEmail,
  isValidEntityId,
  isValidPhone,
  sanitizeTextInput,
} from "@/lib/validation";

export type AuthActionResult = {
  success: boolean;
  message?: string;
  error?: string;
  role?: UserRole;
  mustChangePassword?: boolean;
  needsProfessorRules?: boolean;
};

export interface ActiveSessionSummary {
  id: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

async function authenticateAccount(
  loginInput: string,
  password: string,
  options: { requireRole?: UserRole } = {}
): Promise<AuthActionResult> {
  const normalizedLogin = loginInput.trim().toLowerCase();

  if (!normalizedLogin || !password) {
    return {
      success: false,
      error: "يرجى إدخال البريد الإلكتروني أو المعرّف وكلمة المرور.",
    };
  }

  if (
    normalizedLogin.length < 3 ||
    normalizedLogin.length > 120 ||
    Array.from(password).length > MAX_PASSWORD_LENGTH
  ) {
    await logSecurityEvent({
      eventType: "AUTH_LOGIN_FAILED",
      severity: "WARN",
      actorLabel: normalizedLogin.slice(0, 64),
      details: "Malformed login identifier or oversized password rejected",
    });
    return {
      success: false,
      error: "بيانات الدخول غير صحيحة.",
    };
  }

  const allowedCheck = await checkLoginAttemptAllowed(normalizedLogin);
  if (!allowedCheck.allowed) {
    const waitMinutes = Math.max(1, Math.ceil(allowedCheck.retryAfterSeconds / 60));
    return {
      success: false,
      error: `تم تجاوز عدد المحاولات المسموح بها. أعد المحاولة بعد ${waitMinutes} دقيقة.`,
    };
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedLogin }, { identifier: normalizedLogin }],
    },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      professorRulesAcceptedAt: true,
    },
  });

  if (!user) {
    dummyPasswordVerify();
    await recordFailedLoginAttempt(normalizedLogin);
    await logSecurityEvent({
      eventType: "AUTH_LOGIN_FAILED",
      severity: "WARN",
      actorLabel: normalizedLogin,
      details: "Login attempted for non-existent user",
    });
    return {
      success: false,
      error: "بيانات الدخول غير صحيحة.",
    };
  }

  const pwCheck = await verifyPassword(password, user.passwordHash);
  if (!pwCheck.valid || !user.isActive || (options.requireRole && user.role !== options.requireRole)) {
    await recordFailedLoginAttempt(normalizedLogin);
    await logSecurityEvent({
      eventType: "AUTH_LOGIN_FAILED",
      severity: "WARN",
      actorId: user.id,
      actorLabel: user.email,
      details: !user.isActive
        ? "Login blocked: suspended account"
        : options.requireRole && user.role !== options.requireRole
          ? `Role mismatch login blocked (expected ${options.requireRole})`
          : "Invalid password attempt",
    });
    return {
      success: false,
      error: !user.isActive
        ? "هذا الحساب معطل حالياً. يرجى التواصل مع الإدارة."
        : "بيانات الدخول غير صحيحة.",
    };
  }

  if (pwCheck.needsRehash) {
    await prisma.user
      .update({
        where: { id: user.id },
        data: {
          passwordHash: hashPassword(password),
          passwordChangedAt: new Date(),
        },
      })
      .catch(() => {});
  }

  await clearLoginFailures(normalizedLogin);

  const { token, sessionId } = await createUserSession({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });
  await setSessionCookie(token);

  await prisma.user
    .update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    })
    .catch(() => {});

  await logSecurityEvent({
    eventType: "AUTH_LOGIN_SUCCESS",
    severity: "INFO",
    actorId: user.id,
    actorLabel: user.email,
    targetId: sessionId,
    details: `Successful login (role=${user.role})`,
  });

  return {
    success: true,
    role: user.role,
    mustChangePassword: Boolean(user.mustChangePassword),
    needsProfessorRules:
      user.role === "PROFESSOR" && !user.professorRulesAcceptedAt,
  };
}

export async function loginWithCredentials(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  void prevState;
  try {
    const loginInput =
      typeof formData.get("email") === "string"
        ? (formData.get("email") as string)
        : typeof formData.get("username") === "string"
          ? (formData.get("username") as string)
          : "";
    const password =
      typeof formData.get("password") === "string"
        ? (formData.get("password") as string)
        : "";

    return await authenticateAccount(loginInput, password);
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`loginWithCredentials failed [${errorId}]:`, err);
    return {
      success: false,
      error: `حدث خطأ تقني غير متوقع (المرجع: ${errorId}).`,
    };
  }
}

export async function loginAdmin(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  void prevState;
  try {
    const loginInput =
      typeof formData.get("username") === "string"
        ? (formData.get("username") as string)
        : typeof formData.get("email") === "string"
          ? (formData.get("email") as string)
          : "";
    const password =
      typeof formData.get("password") === "string"
        ? (formData.get("password") as string)
        : "";

    return await authenticateAccount(loginInput, password, { requireRole: "ADMIN" });
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`loginAdmin failed [${errorId}]:`, err);
    return {
      success: false,
      error: `حدث خطأ تقني غير متوقع (المرجع: ${errorId}).`,
    };
  }
}

export async function registerStudentAction(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  void prevState;
  try {
    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "student-register",
      identifier: meta.ipHash,
      maxRequests: 8,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return {
        success: false,
        error: "محاولات تسجيل كثيرة جداً. يرجى الانتظار بضع دقائق.",
      };
    }

    const name = sanitizeTextInput(formData.get("name"), 100);
    const email = sanitizeTextInput(formData.get("email"), 120).toLowerCase();
    const phone = sanitizeTextInput(formData.get("phone"), 24);
    const rawFaculty = sanitizeTextInput(formData.get("facultyAcronym"), 16).toUpperCase();
    const facultyAcronym = (ALLOWED_FACULTY_ACRONYMS as readonly string[]).includes(rawFaculty)
      ? rawFaculty
      : null;

    const password =
      typeof formData.get("password") === "string"
        ? (formData.get("password") as string)
        : "";
    const confirmPassword =
      typeof formData.get("confirmPassword") === "string"
        ? (formData.get("confirmPassword") as string)
        : "";
    const acceptTerms =
      formData.get("acceptTerms") === "on" || formData.get("acceptTerms") === "true";

    if (name.length < 3) {
      return {
        success: false,
        error: "يرجى إدخال الاسم الكامل (3 أحرف على الأقل).",
      };
    }
    if (!isValidEmail(email)) {
      return {
        success: false,
        error: "يرجى إدخال بريد إلكتروني صحيح.",
      };
    }
    if (!isValidPhone(phone)) {
      return {
        success: false,
        error: "يرجى إدخال رقم هاتف صحيح (8 إلى 15 رقماً).",
      };
    }
    if (password !== confirmPassword) {
      return {
        success: false,
        error: "كلمتا المرور غير متطابقتين.",
      };
    }

    const policy = validatePasswordPolicy(password, email);
    if (!policy.valid) {
      return {
        success: false,
        error: policy.errors.join(" "),
      };
    }

    if (!acceptTerms) {
      return {
        success: false,
        error: "يجب قراءة والموافقة على شروط الاستخدام للطلبة لإتمام التسجيل.",
      };
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return {
        success: false,
        error: "يوجد حساب مسجل مسبقاً بهذا البريد الإلكتروني. استخدم تسجيل الدخول بالبريد الإلكتروني.",
      };
    }

    const created = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        role: "STUDENT",
        facultyAcronym,
        passwordHash: hashPassword(policy.normalized),
        isActive: true,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        studentTermsAcceptedAt: new Date(),
        lastLoginAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    const { token } = await createUserSession(created);
    await setSessionCookie(token);

    await logSecurityEvent({
      eventType: "STUDENT_REGISTERED",
      severity: "INFO",
      actorId: created.id,
      actorLabel: created.email,
      details: `New student registered${facultyAcronym ? ` (${facultyAcronym})` : ""}`,
    });

    revalidatePath("/");
    revalidatePath("/upload");
    revalidatePath("/admin");

    return {
      success: true,
      role: "STUDENT",
      message: "تم إنشاء حساب الطالب بنجاح!",
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`registerStudentAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر إتمام التسجيل حالياً (المرجع: ${errorId}).`,
    };
  }
}

export async function acceptProfessorRulesAction(
  accepted: boolean
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "PROFESSOR") {
      return {
        success: false,
        error: "هذه العملية مخصصة لحسابات الأساتذة فقط.",
      };
    }
    if (!accepted) {
      return {
        success: false,
        error: "يجب الموافقة على قوانين النشر والتداول المفتوح للأستاذ.",
      };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { professorRulesAcceptedAt: new Date() },
    });

    await logSecurityEvent({
      eventType: "PROFESSOR_RULES_ACCEPTED",
      severity: "INFO",
      actorId: user.id,
      actorLabel: user.email,
      details: "Professor accepted mandatory open-circulation rules modal",
    });

    revalidatePath("/upload");
    revalidatePath("/my-submissions");
    return { success: true };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`acceptProfessorRulesAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر تسجيل الموافقة (المرجع: ${errorId}).`,
    };
  }
}

export async function changeOwnPassword(
  prevState: AuthActionResult | null,
  formData: FormData
): Promise<AuthActionResult> {
  void prevState;
  try {
    const current = await getCurrentUser();
    if (!current) {
      return {
        success: false,
        error: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً.",
      };
    }

    const rl = await consumeRateLimit({
      scope: "change-password",
      identifier: current.id,
      maxRequests: 8,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return {
        success: false,
        error: "محاولات تغيير كلمة المرور كثيرة جداً. يرجى الانتظار قليلاً.",
      };
    }

    const currentPassword =
      typeof formData.get("currentPassword") === "string"
        ? (formData.get("currentPassword") as string)
        : "";
    const newPassword =
      typeof formData.get("newPassword") === "string"
        ? (formData.get("newPassword") as string)
        : "";
    const confirmPassword =
      typeof formData.get("confirmPassword") === "string"
        ? (formData.get("confirmPassword") as string)
        : "";

    if (!currentPassword || !newPassword || !confirmPassword) {
      return {
        success: false,
        error: "يرجى ملء جميع حقول كلمة المرور.",
      };
    }
    if (newPassword !== confirmPassword) {
      return {
        success: false,
        error: "كلمتا المرور الجديدتان غير متطابقتين.",
      };
    }

    const policy = validatePasswordPolicy(newPassword, current.email);
    if (!policy.valid) {
      return {
        success: false,
        error: policy.errors.join(" "),
      };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: current.id },
      select: { id: true, passwordHash: true },
    });
    if (!dbUser) {
      return { success: false, error: "الحساب غير موجود." };
    }

    const checkCurrent = await verifyPassword(currentPassword, dbUser.passwordHash);
    if (!checkCurrent.valid) {
      await logSecurityEvent({
        eventType: "PASSWORD_CHANGE_FAILED",
        severity: "WARN",
        actorId: current.id,
        actorLabel: current.email,
        details: "Current password mismatch during changeOwnPassword",
      });
      return {
        success: false,
        error: "كلمة المرور الحالية غير صحيحة.",
      };
    }

    const checkReuse = await verifyPassword(policy.normalized, dbUser.passwordHash);
    if (checkReuse.valid) {
      return {
        success: false,
        error: "يجب اختيار كلمة مرور جديدة تختلف عن كلمة المرور الحالية.",
      };
    }

    await prisma.user.update({
      where: { id: current.id },
      data: {
        passwordHash: hashPassword(policy.normalized),
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
    });

    const revokedOtherCount = await revokeOtherUserSessions(current.id, current.sessionId);

    await logSecurityEvent({
      eventType: "PASSWORD_CHANGED",
      severity: "INFO",
      actorId: current.id,
      actorLabel: current.email,
      details: `Password updated; ${revokedOtherCount} other session(s) terminated`,
    });

    revalidatePath("/admin");
    revalidatePath("/admin/security");
    revalidatePath("/my-submissions");
    revalidatePath("/upload");

    return {
      success: true,
      message: "تم تحديث كلمة المرور بنجاح وتأمين الجلسة الحالية.",
      mustChangePassword: false,
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`changeOwnPassword failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر تحديث كلمة المرور (المرجع: ${errorId}).`,
    };
  }
}

export async function listMyActiveSessions(): Promise<ActiveSessionSummary[]> {
  const session = await getSession();
  if (!session) return [];

  const rows = await prisma.userSession.findMany({
    where: {
      userId: session.id,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { lastActiveAt: "desc" },
    select: {
      id: true,
      userAgent: true,
      createdAt: true,
      lastActiveAt: true,
      expiresAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    userAgent: row.userAgent || "Navigateur inconnu",
    createdAt: row.createdAt.toISOString(),
    lastActiveAt: row.lastActiveAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    isCurrent: row.id === session.sessionId,
  }));
}

export async function revokeOwnSessionsAction(input: {
  sessionId?: string;
  revokeAllOthers?: boolean;
  currentPassword: string;
}): Promise<AuthActionResult> {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "الجلسة غير صالحة." };
    }

    if (!input.currentPassword) {
      return {
        success: false,
        error: "يرجى إدخال كلمة المرور الحالية لتأكيد الإجراء.",
      };
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.id },
      select: { passwordHash: true },
    });
    if (!dbUser || !(await verifyPassword(input.currentPassword, dbUser.passwordHash)).valid) {
      return { success: false, error: "كلمة المرور غير صحيحة." };
    }

    if (input.revokeAllOthers) {
      const count = await revokeOtherUserSessions(session.id, session.sessionId);
      await logSecurityEvent({
        eventType: "SESSIONS_REVOKED",
        severity: "INFO",
        actorId: session.id,
        actorLabel: session.email,
        details: `Revoked ${count} other active session(s)`,
      });
      revalidatePath("/admin/security");
      return {
        success: true,
        message: `تم إنهاء ${count} جلسة أخرى بنجاح.`,
      };
    }

    if (!input.sessionId || !isValidEntityId(input.sessionId)) {
      return { success: false, error: "معرّف الجلسة غير صالح." };
    }

    await prisma.userSession.updateMany({
      where: {
        id: input.sessionId,
        userId: session.id,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    revalidatePath("/admin/security");
    return {
      success: true,
      message: "تم إنهاء الجلسة المحددة.",
    };
  } catch (err) {
    const errorId = randomHex(4);
    console.error(`revokeOwnSessionsAction failed [${errorId}]:`, err);
    return {
      success: false,
      error: `تعذر إنهاء الجلسة (المرجع: ${errorId}).`,
    };
  }
}

export async function logoutAction() {
  const session = await getSession();
  if (session) {
    await logSecurityEvent({
      eventType: "AUTH_LOGOUT",
      severity: "INFO",
      actorId: session.id,
      actorLabel: session.email,
      targetId: session.sessionId,
      details: "User logged out",
    });
  }
  await clearSessionCookie();
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/upload");
  revalidatePath("/my-submissions");
}
