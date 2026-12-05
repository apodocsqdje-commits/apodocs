"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createProfessorAction,
  deleteUserAccountAction,
  resetUserPasswordAction,
  toggleUserActiveAction,
  type AdminUserActionResult,
} from "@/actions/adminUsersAction";
import { ALLOWED_FACULTY_ACRONYMS } from "@/lib/appConfig";
import PasswordStrengthMeter from "./PasswordStrengthMeter";
import {
  UserPlus,
  KeyRound,
  Search,
  Copy,
  Check,
  ShieldCheck,
  GraduationCap,
  Users,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Power,
  Trash2,
  X,
  Phone,
  Building2,
  Eye,
  EyeOff,
} from "lucide-react";

export interface ManagedUserRow {
  id: string;
  name: string;
  email: string;
  identifier: string | null;
  phone: string | null;
  role: "ADMIN" | "PROFESSOR" | "STUDENT";
  facultyAcronym: string | null;
  departmentInfo: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  professorRulesAcceptedAt: string | null;
  studentTermsAcceptedAt: string | null;
  createdAt: string;
  docsCount: number;
}

export default function AdminUsersPanel({
  users,
  currentAdminId,
}: {
  users: ManagedUserRow[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [roleFilter, setRoleFilter] = useState<"ALL" | "PROFESSOR" | "STUDENT">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [profPassword, setProfPassword] = useState("");
  const [profEmail, setProfEmail] = useState("");
  const [autoGenerateProfPw, setAutoGenerateProfPw] = useState(true);
  const [showProfPw, setShowProfPw] = useState(false);

  const [revealedCredential, setRevealedCredential] = useState<{
    title: string;
    name: string;
    email: string;
    identifier?: string | null;
    password: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<ManagedUserRow | null>(null);
  const [resetMode, setResetMode] = useState<"auto" | "custom">("auto");
  const [customResetPw, setCustomResetPw] = useState("");
  const [showCustomResetPw, setShowCustomResetPw] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const handleCreateProfessor = async (
    prevState: AdminUserActionResult | null,
    formData: FormData
  ): Promise<AdminUserActionResult> => {
    formData.set("autoGenerate", autoGenerateProfPw ? "true" : "false");
    const res = await createProfessorAction(prevState, formData);
    if (res.success && res.temporaryPassword && res.targetEmail) {
      setRevealedCredential({
        title: "تم إنشاء حساب الأستاذ بنجاح — انسخ كلمة المرور المؤقتة الآن",
        name: res.targetName || "",
        email: res.targetEmail,
        identifier: res.targetIdentifier,
        password: res.temporaryPassword,
      });
      setProfPassword("");
      setProfEmail("");
      router.refresh();
    }
    return res;
  };

  const [createState, createAction, isCreating] = useActionState<
    AdminUserActionResult | null,
    FormData
  >(handleCreateProfessor, null);

  const handleResetConfirm = async () => {
    if (!resetTarget) return;
    setResetError(null);
    setIsResetting(true);
    try {
      const res = await resetUserPasswordAction({
        userId: resetTarget.id,
        autoGenerate: resetMode === "auto",
        customPassword: resetMode === "custom" ? customResetPw : undefined,
      });
      if (!res.success) {
        setResetError(res.error || "تعذر إعادة تعيين كلمة المرور.");
        return;
      }
      if (res.temporaryPassword && res.targetEmail) {
        setRevealedCredential({
          title: "تمت إعادة تعيين كلمة المرور — أرسل هذه الكلمة المؤقتة لصاحب الحساب",
          name: res.targetName || resetTarget.name,
          email: res.targetEmail,
          identifier: res.targetIdentifier,
          password: res.temporaryPassword,
        });
      }
      setResetTarget(null);
      setCustomResetPw("");
      router.refresh();
    } finally {
      setIsResetting(false);
    }
  };

  const handleToggleActive = async (u: ManagedUserRow) => {
    setBusyUserId(u.id);
    try {
      const res = await toggleUserActiveAction({
        userId: u.id,
        isActive: !u.isActive,
      });
      if (!res.success) alert(res.error);
      else router.refresh();
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (u: ManagedUserRow) => {
    if (!window.confirm(`حذف حساب "${u.name}" (${u.email})؟ الوثائق المنشورة ستظل محفوظة.`)) {
      return;
    }
    setBusyUserId(u.id);
    try {
      const res = await deleteUserAccountAction(u.id);
      if (!res.success) alert(res.error);
      else router.refresh();
    } finally {
      setBusyUserId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.identifier || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q) ||
      (u.facultyAcronym || "").toLowerCase().includes(q)
    );
  });

  const handleCopyCredentials = async () => {
    if (!revealedCredential) return;
    const text = `ApoDocs Login\nName: ${revealedCredential.name}\nEmail: ${revealedCredential.email}${
      revealedCredential.identifier ? `\nID: ${revealedCredential.identifier}` : ""
    }\nTemporary Password: ${revealedCredential.password}`;
    await navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* One-Time Temporary Credential Display */}
      {revealedCredential && (
        <div className="rounded-3xl border-2 border-emerald-400 bg-emerald-50 p-5 sm:p-6 shadow-md space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-900">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">
                  {revealedCredential.title}
                </h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  لأسباب أمنية (DGSSI/ASVS)، لا تُخزن كلمات المرور بشكل مقروء في قاعدة البيانات. انسخ هذه البيانات الآن وسيُطلب من المستخدم تغييرها عند الدخول.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRevealedCredential(null)}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="bg-white rounded-2xl border border-emerald-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono"
            dir="ltr"
          >
            <div>
              <span className="text-gray-400 block text-[10px]">Email / Login</span>
              <strong className="text-gray-900 break-all">{revealedCredential.email}</strong>
            </div>
            {revealedCredential.identifier && (
              <div>
                <span className="text-gray-400 block text-[10px]">Professor ID</span>
                <strong className="text-gray-900">{revealedCredential.identifier}</strong>
              </div>
            )}
            <div>
              <span className="text-gray-400 block text-[10px]">Temporary Password</span>
              <strong className="text-emerald-700 text-sm select-all">
                {revealedCredential.password}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCopyCredentials()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            {copiedKey ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedKey ? "تم النسخ!" : "نسخ بيانات الدخول لإرسالها"}</span>
          </button>
        </div>
      )}

      {/* Provision Professor Form */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-7 shadow-xs">
        <div className="flex items-center gap-3 pb-4 mb-5 border-b border-gray-100">
          <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
              إنشاء حساب أستاذ جديد (Professor Provisioning)
            </h2>
            <p className="text-xs text-gray-500">
              يمكن للأستاذ الدخول بالبريد الإلكتروني أو المعرّف الأكاديمي ونشر ملفات PDF مباشرة بعد الموافقة على ميثاق الأستاذ.
            </p>
          </div>
        </div>

        <form action={createAction} className="space-y-4">
          {createState?.error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{createState.error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                الاسم الكامل للأستاذ *
              </label>
              <input
                name="name"
                type="text"
                required
                minLength={3}
                placeholder="د. محمد ..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                البريد الإلكتروني *
              </label>
              <input
                name="email"
                type="email"
                required
                dir="ltr"
                value={profEmail}
                onChange={(e) => setProfEmail(e.target.value)}
                placeholder="prof@ump.ac.ma"
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                المعرّف الأكاديمي (اختياري)
              </label>
              <input
                name="identifier"
                type="text"
                dir="ltr"
                placeholder="PROF-FSAN-01"
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                الكلية *
              </label>
              <select
                name="facultyAcronym"
                required
                defaultValue="FSAN"
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ALLOWED_FACULTY_ACRONYMS.map((ac) => (
                  <option key={ac} value={ac}>
                    {ac}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                الشعبة / التخصص (اختياري)
              </label>
              <input
                name="departmentInfo"
                type="text"
                placeholder="Informatique / Economie..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-gray-700">كلمة المرور المؤقتة</label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-blue-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoGenerateProfPw}
                    onChange={(e) => setAutoGenerateProfPw(e.target.checked)}
                    className="rounded border-gray-300 text-blue-600"
                  />
                  <span>توليد تلقائي آمن</span>
                </label>
              </div>
              {autoGenerateProfPw ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-800">
                  سيتم توليد كلمة مرور قوية (Apo-...) وعرضها لك لنسخها بعد الإنشاء.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <input
                      name="password"
                      type={showProfPw ? "text" : "password"}
                      required
                      minLength={12}
                      dir="ltr"
                      value={profPassword}
                      onChange={(e) => setProfPassword(e.target.value)}
                      placeholder="12+ characters"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowProfPw((v) => !v)}
                      className="absolute top-1/2 -translate-y-1/2 right-3 text-gray-400 cursor-pointer"
                    >
                      {showProfPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {profPassword && (
                    <div dir="ltr">
                      <PasswordStrengthMeter password={profPassword} username={profEmail} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isCreating}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري الإنشاء...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>إنشاء حساب الأستاذ</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Directory of Professors & Students */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/40">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-extrabold text-gray-900">
              دليل الأساتذة والطلبة واستعادة كلمات المرور ({filteredUsers.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، البريد، الهاتف..."
                className="pr-9 pl-3 py-1.5 text-xs bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) =>
                setRoleFilter(e.target.value as "ALL" | "PROFESSOR" | "STUDENT")
              }
              className="px-3 py-1.5 text-xs font-bold bg-white border border-gray-300 rounded-xl"
            >
              <option value="ALL">الكل (أساتذة وطلبة)</option>
              <option value="PROFESSOR">الأساتذة فقط</option>
              <option value="STUDENT">الطلبة فقط</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-500">
                <th className="p-3">المستخدم</th>
                <th className="p-3">الدور والكلية</th>
                <th className="p-3">الاتصال والمعرّف</th>
                <th className="p-3">المساهمات والحالة</th>
                <th className="p-3 text-left">إدارة وكلمة المرور</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentAdminId;
                return (
                  <tr key={u.id} className="hover:bg-gray-50/70">
                    <td className="p-3">
                      <p className="font-bold text-gray-900">{u.name}</p>
                      <p className="text-[11px] text-gray-500" dir="ltr">
                        {u.email}
                      </p>
                    </td>

                    <td className="p-3 space-y-1">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.role === "ADMIN"
                            ? "bg-purple-100 text-purple-800"
                            : u.role === "PROFESSOR"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {u.role === "PROFESSOR" ? (
                          <GraduationCap className="w-3 h-3" />
                        ) : (
                          <ShieldCheck className="w-3 h-3" />
                        )}
                        <span>
                          {u.role === "ADMIN"
                            ? "مدير"
                            : u.role === "PROFESSOR"
                              ? "أستاذ"
                              : "طالب"}
                        </span>
                      </span>
                      {(u.facultyAcronym || u.departmentInfo) && (
                        <div className="flex items-center gap-1 text-[11px] text-gray-600">
                          <Building2 className="w-3 h-3 text-gray-400" />
                          <span>
                            {u.facultyAcronym || ""}
                            {u.departmentInfo ? ` • ${u.departmentInfo}` : ""}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3 text-[11px] text-gray-600 space-y-0.5" dir="ltr">
                      {u.identifier && <div className="font-mono">ID: {u.identifier}</div>}
                      {u.phone && (
                        <div className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-gray-400" />
                          <span>{u.phone}</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3 space-y-1">
                      <div className="font-bold text-gray-800">{u.docsCount} وثيقة</div>
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {u.isActive ? "نشط" : "معطل"}
                        </span>
                        {u.mustChangePassword && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800">
                            بانتظار تغيير كلمة المرور
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3 text-left">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setResetMode("auto");
                            setCustomResetPw("");
                            setResetError(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>إعادة تعيين كلمة المرور</span>
                        </button>

                        {!isSelf && u.role !== "ADMIN" && (
                          <>
                            <button
                              type="button"
                              disabled={busyUserId === u.id}
                              onClick={() => void handleToggleActive(u)}
                              className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
                              title={u.isActive ? "تعليق الحساب" : "تفعيل الحساب"}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={busyUserId === u.id}
                              onClick={() => void handleDeleteUser(u)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                              title="حذف الحساب"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Password Reset Modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setResetTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-gray-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">
                إعادة تعيين كلمة مرور: {resetTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              سيتم سحب جميع الجلسات النشطة لهذا الحساب وإصدار كلمة مرور مؤقتة جديدة تظهر لك لنسخها وإرسالها لصاحب الحساب عند نسيان كلمته السابقة.
            </p>

            {resetError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {resetError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setResetMode("auto")}
                className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                  resetMode === "auto"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-gray-50 text-gray-700 border-gray-200"
                }`}
              >
                توليد كلمة مرور مؤقتة
              </button>
              <button
                type="button"
                onClick={() => setResetMode("custom")}
                className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                  resetMode === "custom"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-gray-50 text-gray-700 border-gray-200"
                }`}
              >
                إدخال كلمة مرور يدوياً
              </button>
            </div>

            {resetMode === "custom" && (
              <div className="space-y-2">
                <div className="relative">
                  <input
                    type={showCustomResetPw ? "text" : "password"}
                    value={customResetPw}
                    onChange={(e) => setCustomResetPw(e.target.value)}
                    dir="ltr"
                    minLength={12}
                    placeholder="Minimum 12 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-300 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomResetPw((v) => !v)}
                    className="absolute top-1/2 -translate-y-1/2 right-3 text-gray-400 cursor-pointer"
                  >
                    {showCustomResetPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {customResetPw && (
                  <div dir="ltr">
                    <PasswordStrengthMeter password={customResetPw} username={resetTarget.email} />
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={() => void handleResetConfirm()}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>تأكيد وإصدار الكلمة المؤقتة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
