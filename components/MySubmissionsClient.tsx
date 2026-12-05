"use client";

import { useState } from "react";
import Link from "next/link";
import type { UserRole } from "@prisma/client";
import type { ActiveSessionSummary } from "@/actions/authAction";
import type { DocumentCardItem } from "./DocumentCard";
import { DOC_TYPE_META } from "@/lib/docTypes";
import DocumentPreviewModal, { type PreviewDocumentData } from "./DocumentPreviewModal";
import AccountSecurityPanel from "./AccountSecurityPanel";
import LogoutButton from "./LogoutButton";
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Download,
  Heart,
  PlusCircle,
  KeyRound,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface MySubmissionsClientProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    facultyAcronym: string | null;
    mustChangePassword: boolean;
  };
  submissions: DocumentCardItem[];
  initialSessions: ActiveSessionSummary[];
  initialTab?: string;
}

export default function MySubmissionsClient({
  user,
  submissions,
  initialSessions,
  initialTab,
}: MySubmissionsClientProps) {
  const [activeTab, setActiveTab] = useState<"submissions" | "security">(
    initialTab === "security" || user.mustChangePassword ? "security" : "submissions"
  );
  const [previewDoc, setPreviewDoc] = useState<PreviewDocumentData | null>(null);

  const approvedCount = submissions.filter((d) => d.status === "APPROVED").length;
  const pendingCount = submissions.filter((d) => d.status === "PENDING").length;
  const rejectedCount = submissions.filter((d) => d.status === "REJECTED").length;
  const totalDownloads = submissions.reduce((sum, d) => sum + (d.downloads || 0), 0);
  const totalViews = submissions.reduce((sum, d) => sum + (d.views || 0), 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 w-full space-y-6" dir="rtl">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
            {user.role === "PROFESSOR"
              ? "فضاء الأستاذ"
              : user.role === "STUDENT"
                ? "فضاء الطالب"
                : "حساب المدير"}
            {user.facultyAcronym ? ` • ${user.facultyAcronym}` : ""}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900">
            مرحباً، {user.name}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5" dir="ltr">
            {user.email}
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("submissions")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition flex items-center gap-1.5 ${
              activeTab === "submissions"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>منشوراتي ({submissions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition flex items-center gap-1.5 ${
              activeTab === "security"
                ? "bg-blue-600 text-white"
                : user.mustChangePassword
                  ? "bg-amber-100 text-amber-900 border border-amber-300"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>كلمة المرور والجلسات</span>
          </button>

          <Link
            href="/upload"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>نشر / إرسال جديد</span>
          </Link>

          <LogoutButton redirectTo="/login" />
        </div>
      </div>

      {activeTab === "security" ? (
        <div dir="ltr">
          <AccountSecurityPanel
            username={user.email}
            mustChangePassword={user.mustChangePassword}
            initialSessions={initialSessions}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quick Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-extrabold text-emerald-700">{approvedCount}</p>
              <p className="text-xs text-gray-500 mt-0.5">منشورة ومعتمدة</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-extrabold text-amber-600">{pendingCount}</p>
              <p className="text-xs text-gray-500 mt-0.5">قيد المراجعة</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-extrabold text-red-600">{rejectedCount}</p>
              <p className="text-xs text-gray-500 mt-0.5">مرفوضة</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4 text-center">
              <p className="text-xl font-extrabold text-blue-600">{totalDownloads}</p>
              <p className="text-xs text-gray-500 mt-0.5">التحميلات</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4 text-center col-span-2 sm:col-span-1">
              <p className="text-xl font-extrabold text-indigo-600">{totalViews}</p>
              <p className="text-xs text-gray-500 mt-0.5">المشاهدات</p>
            </div>
          </div>

          {submissions.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-10 text-center space-y-3">
              <FileText className="w-10 h-10 text-gray-300 mx-auto" />
              <p className="text-base font-bold text-gray-800">لا توجد منشورات بعد في حسابك</p>
              <p className="text-xs sm:text-sm text-gray-500">
                {user.role === "STUDENT"
                  ? "ارفع أول ملخص دراسي (PDF أو صور مضغوطة إلى PDF) لدعم زملائك!"
                  : "ابدأ بنشر أول دعم بيداغوجي PDF لطلبتك مباشرة في الفهرس."}
              </p>
              <Link
                href="/upload"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                <PlusCircle className="w-4 h-4" />
                <span>بدء الرفع الآن</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((doc) => {
                const typeMeta =
                  DOC_TYPE_META[doc.type as keyof typeof DOC_TYPE_META] || DOC_TYPE_META.COURSE;
                return (
                  <div
                    key={doc.id}
                    className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-blue-200 transition"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${typeMeta.badgeBg} ${typeMeta.badgeText} ${typeMeta.badgeBorder}`}
                        >
                          {typeMeta.labelFr} • {typeMeta.labelAr}
                        </span>

                        {doc.status === "APPROVED" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>منشور</span>
                          </span>
                        )}
                        {doc.status === "PENDING" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            <span>قيد المراجعة</span>
                          </span>
                        )}
                        {doc.status === "REJECTED" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                            <XCircle className="w-3 h-3" />
                            <span>مرفوض</span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-gray-900 truncate">
                        {doc.title}
                      </h3>

                      <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span>
                          {doc.subject?.department?.faculty?.acronym} • {doc.subject?.name} (S
                          {doc.subject?.semester})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3.5 h-3.5 text-rose-500" />
                          {doc.likes || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Download className="w-3.5 h-3.5 text-blue-500" />
                          {doc.downloads || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5 text-indigo-500" />
                          {doc.views || 0}
                        </span>
                      </div>

                      {doc.status === "REJECTED" && doc.rejectionReason && (
                        <div className="mt-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            <strong>سبب الرفض:</strong> {doc.rejectionReason}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDoc({
                            id: doc.id,
                            title: doc.title,
                            type: doc.type,
                            fileUrl: doc.fileUrl,
                            status: doc.status,
                            authorName: doc.authorName,
                            likes: doc.likes || 0,
                            createdAt: doc.createdAt,
                            facultyAcronym: doc.subject?.department?.faculty?.acronym,
                            departmentName: doc.subject?.department?.name,
                            subjectName: doc.subject?.name,
                            semester: doc.subject?.semester,
                          })
                        }
                        className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>معاينة</span>
                      </button>

                      <Link
                        href={`/documents/${doc.id}`}
                        className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح</span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <DocumentPreviewModal
        document={previewDoc}
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
