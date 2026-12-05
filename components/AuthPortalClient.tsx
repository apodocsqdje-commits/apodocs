"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import {
  loginWithCredentials,
  registerStudentAction,
  type AuthActionResult,
} from "@/actions/authAction";
import { ALLOWED_FACULTY_ACRONYMS } from "@/lib/appConfig";
import { STUDENT_TERMS_CONTENT } from "@/lib/legalTexts";
import PasswordStrengthMeter from "./PasswordStrengthMeter";
import StudentTermsModal from "./StudentTermsModal";
import {
  Mail,
  Lock,
  User,
  Phone,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Building2,
  FileText,
} from "lucide-react";

interface AuthPortalClientProps {
  initialMode: "login" | "register";
  nextPath?: string;
}

function resolveSafeNextPath(candidate: string | undefined, role: string | undefined): string {
  const defaultRoute =
    role === "ADMIN" ? "/admin" : role === "PROFESSOR" || role === "STUDENT" ? "/upload" : "/";
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return defaultRoute;
  }
  if (candidate.startsWith("/admin") && role !== "ADMIN") {
    return "/upload";
  }
  return candidate;
}

export default function AuthPortalClient({
  initialMode,
  nextPath,
}: AuthPortalClientProps) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regEmail, setRegEmail] = useState("");
  const [regPw, setRegPw] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);

  const [loginState, loginAction, isLoginPending] = useActionState<
    AuthActionResult | null,
    FormData
  >(loginWithCredentials, null);

  const [regState, regAction, isRegPending] = useActionState<
    AuthActionResult | null,
    FormData
  >(registerStudentAction, null);

  useEffect(() => {
    if (loginState?.success) {
      if (loginState.mustChangePassword) {
        window.location.assign(
          loginState.role === "ADMIN"
            ? "/admin/security"
            : "/my-submissions?tab=security"
        );
        return;
      }
      window.location.assign(resolveSafeNextPath(nextPath, loginState.role));
    }
  }, [loginState, nextPath]);

  useEffect(() => {
    if (regState?.success) {
      window.location.assign(resolveSafeNextPath(nextPath, "STUDENT"));
    }
  }, [regState, nextPath]);

  return (
    <div className="w-full max-w-lg mx-auto" dir="rtl">
      <div className="bg-white rounded-3xl border border-gray-200/90 shadow-lg overflow-hidden">
        {/* Top Role Context Pill */}
        <div className="px-6 pt-6 pb-4 bg-gradient-to-br from-blue-50/80 via-white to-emerald-50/50 border-b border-gray-100 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100/80 text-blue-800 text-xs font-bold mb-2">
            <GraduationCap className="w-4 h-4" />
            <span>ApoDocs v1.0 • فضاء الأساتذة والطلبة</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
            {mode === "login"
              ? "تسجيل الدخول بالبريد الإلكتروني"
              : "إنشاء حساب طالب جديد"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            {mode === "login"
              ? "للأساتذة والطلبة: أدخل البريد الإلكتروني (أو المعرّف الأكاديمي) وكلمة المرور"
              : "يتيح لك الحساب رفع ملخصاتك الدراسية (PDF أو صور مضغوطة إلى PDF) ومتابعة اعتمادها"}
          </p>

          {/* Clean Switch Tabs */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-gray-100 border border-gray-200">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === "login"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Connect with Email</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mode === "register"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>تسجيل طالب جديد</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7">
          {mode === "login" ? (
            <form action={loginAction} className="space-y-4">
              {loginState?.error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginState.error}</span>
                </div>
              )}

              {loginState?.success && (
                <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>تم التحقق بنجاح! جاري تحويلك...</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold text-gray-700 mb-1.5"
                >
                  البريد الإلكتروني أو معرّف الأستاذ
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="login-email"
                    name="email"
                    type="text"
                    required
                    maxLength={120}
                    dir="ltr"
                    autoComplete="username"
                    placeholder="name@ump.ac.ma / email"
                    className="w-full pr-10 pl-3.5 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-gray-700 mb-1.5"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="login-password"
                    name="password"
                    type={showLoginPw ? "text" : "password"}
                    required
                    maxLength={128}
                    dir="ltr"
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    className="w-full pr-10 pl-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPw((v) => !v)}
                    aria-label="إظهار أو إخفاء كلمة المرور"
                    className="absolute top-1/2 -translate-y-1/2 left-3 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoginPending}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {isLoginPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تسجيل الدخول...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>دخول إلى الحساب</span>
                  </>
                )}
              </button>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-[11px] sm:text-xs text-gray-600 leading-relaxed">
                <strong>هل نسيت كلمة المرور؟</strong> لحسابات الأساتذة والطلبة، تواصل مع إدارة المنصة لإعادة تعيين كلمة مرور مؤقتة آمنة لحسابك فوراً.
              </div>
            </form>
          ) : (
            <form action={regAction} className="space-y-4">
              {regState?.error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{regState.error}</span>
                </div>
              )}

              <div>
                <label htmlFor="reg-name" className="block text-xs font-bold text-gray-700 mb-1.5">
                  الاسم الكامل للطالب(ة) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="reg-name"
                    name="name"
                    type="text"
                    required
                    minLength={3}
                    maxLength={100}
                    placeholder="الاسم والنسب الكامل"
                    className="w-full pr-10 pl-3.5 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-bold text-gray-700 mb-1.5">
                    البريد الإلكتروني <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      dir="ltr"
                      autoComplete="email"
                      placeholder="student@ump.ac.ma"
                      className="w-full pr-10 pl-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-bold text-gray-700 mb-1.5">
                    رقم الهاتف <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                    <input
                      id="reg-phone"
                      name="phone"
                      type="tel"
                      required
                      dir="ltr"
                      autoComplete="tel"
                      placeholder="06XXXXXXXX"
                      className="w-full pr-10 pl-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reg-faculty" className="block text-xs font-bold text-gray-700 mb-1.5">
                  الكلية (اختياري)
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <select
                    id="reg-faculty"
                    name="facultyAcronym"
                    defaultValue=""
                    className="w-full pr-10 pl-3 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">اختر الكلية...</option>
                    {ALLOWED_FACULTY_ACRONYMS.map((ac) => (
                      <option key={ac} value={ac}>
                        {ac}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="reg-pw" className="block text-xs font-bold text-gray-700 mb-1.5">
                  كلمة المرور (12 حرفاً على الأقل) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="reg-pw"
                    name="password"
                    type={showRegPw ? "text" : "password"}
                    required
                    minLength={12}
                    maxLength={128}
                    value={regPw}
                    onChange={(e) => setRegPw(e.target.value)}
                    dir="ltr"
                    autoComplete="new-password"
                    placeholder="عبارة مرور قوية من 12 حرفاً+"
                    className="w-full pr-10 pl-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPw((v) => !v)}
                    className="absolute top-1/2 -translate-y-1/2 left-3 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showRegPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {regPw && (
                  <div className="mt-2" dir="ltr">
                    <PasswordStrengthMeter password={regPw} username={regEmail} />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-bold text-gray-700 mb-1.5">
                  تأكيد كلمة المرور <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
                  <input
                    id="reg-confirm"
                    name="confirmPassword"
                    type={showRegConfirm ? "text" : "password"}
                    required
                    minLength={12}
                    maxLength={128}
                    dir="ltr"
                    autoComplete="new-password"
                    placeholder="أعد كتابة كلمة المرور"
                    className="w-full pr-10 pl-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirm((v) => !v)}
                    className="absolute top-1/2 -translate-y-1/2 left-3 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showRegConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    name="acceptTerms"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    required
                    className="mt-0.5 w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                  />
                  <span className="text-xs font-semibold text-gray-800 leading-relaxed">
                    {STUDENT_TERMS_CONTENT.checkboxLabelAr}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setTermsModalOpen(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>قراءة النص الكامل لشروط الاستخدام للطلبة</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isRegPending}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {isRegPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري إنشاء الحساب...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>إنشاء حساب الطالب والمتابعة</span>
                  </>
                )}
              </button>

              <p className="text-center text-xs text-gray-500">
                لديك حساب مسبقاً؟{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  Connect with Email
                </button>
              </p>
            </form>
          )}
        </div>

        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <Link href="/documents" className="hover:text-blue-600 font-semibold">
            ← العودة لتصفح الوثائق
          </Link>
          <Link href="/admin/login" className="hover:text-gray-800 font-semibold">
            دخول الإدارة
          </Link>
        </div>
      </div>

      <StudentTermsModal
        isOpen={termsModalOpen}
        onClose={() => setTermsModalOpen(false)}
        onAcceptAndClose={() => {
          setAcceptTerms(true);
          setTermsModalOpen(false);
        }}
      />
    </div>
  );
}
