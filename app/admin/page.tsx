import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ALL_DOC_TYPES, DOC_TYPE_META } from "@/lib/docTypes";
import { ALLOWED_FACULTY_ACRONYMS } from "@/lib/appConfig";
import { requireAdminUser } from "@/lib/sessionPermissions";
import AdminSidebarLayout from "@/components/AdminSidebarLayout";
import AdminDocumentsTable, { type AdminDocItem } from "@/components/AdminDocumentsTable";
import { DismissRemarkButton } from "@/components/SuperAdminRemarkActions";
import ApproveButton from "@/components/ApproveButton";
import RejectButton from "@/components/RejectButton";
import {
  FileText,
  Users,
  GraduationCap,
  Clock,
  Heart,
  Download,
  Eye,
  Award,
  ShieldCheck,
  MessageSquareWarning,
  Trash2,
  UserPlus,
} from "lucide-react";

export const metadata = {
  title: "لوحة تحكم الإدارة | ApoDocs v1.0",
  description:
    "لوحة الإدارة الشاملة لإحصائيات المنصة، مراجعة ملخصات الطلبة، وتدبير حسابات الأساتذة والطلبة.",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const admin = await requireAdminUser();
  if (!admin) {
    redirect("/admin/login");
  }

  const [
    documents,
    faculties,
    userRoleCounts,
    topStudentsRaw,
    remarks,
    deletions,
    securityLogs,
  ] = await Promise.all([
    prisma.document.findMany({
      orderBy: { createdAt: "desc" },
      take: 400,
      select: {
        id: true,
        title: true,
        type: true,
        faculty: true,
        fileUrl: true,
        status: true,
        authorName: true,
        likes: true,
        views: true,
        downloads: true,
        createdAt: true,
        rejectionReason: true,
        rejectedBy: true,
        remarkReason: true,
        remarkBy: true,
        remarkAt: true,
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        subject: {
          select: {
            name: true,
            semester: true,
            department: {
              select: {
                name: true,
                faculty: {
                  select: {
                    name: true,
                    acronym: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.faculty.findMany({
      orderBy: { acronym: "asc" },
      select: { id: true, name: true, acronym: true },
    }),
    prisma.user.groupBy({
      by: ["role"],
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: { role: "STUDENT" },
      select: {
        id: true,
        name: true,
        email: true,
        facultyAcronym: true,
        documents: {
          where: { status: "APPROVED" },
          select: {
            likes: true,
            downloads: true,
            views: true,
          },
        },
      },
    }),
    prisma.documentRemark.findMany({
      where: { resolved: false },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        documentId: true,
        reason: true,
        searchContext: true,
        authorLabel: true,
        createdAt: true,
        document: {
          select: { title: true },
        },
      },
    }),
    prisma.deletionLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        title: true,
        faculty: true,
        reason: true,
        deletedBy: true,
        createdAt: true,
      },
    }),
    prisma.securityAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        eventType: true,
        severity: true,
        actorLabel: true,
        details: true,
        createdAt: true,
      },
    }),
  ]);

  const roleCountsMap: Record<string, number> = { ADMIN: 0, PROFESSOR: 0, STUDENT: 0 };
  for (const r of userRoleCounts) {
    roleCountsMap[r.role] = r._count._all;
  }
  const totalAccounts =
    roleCountsMap.ADMIN + roleCountsMap.PROFESSOR + roleCountsMap.STUDENT;

  const approvedDocs = documents.filter((d) => d.status === "APPROVED");
  const pendingDocs = documents.filter((d) => d.status === "PENDING");
  const totalLikes = approvedDocs.reduce((acc, d) => acc + d.likes, 0);
  const totalDownloads = approvedDocs.reduce((acc, d) => acc + d.downloads, 0);
  const totalViews = approvedDocs.reduce((acc, d) => acc + d.views, 0);

  const typeCounts: Record<string, number> = {};
  for (const t of ALL_DOC_TYPES) typeCounts[t] = 0;
  for (const d of approvedDocs) {
    typeCounts[d.type] = (typeCounts[d.type] || 0) + 1;
  }

  const facultyCounts: Record<string, number> = {};
  for (const f of ALLOWED_FACULTY_ACRONYMS) facultyCounts[f] = 0;
  for (const d of approvedDocs) {
    const ac = d.faculty || d.subject?.department?.faculty?.acronym || "";
    if (ac) facultyCounts[ac] = (facultyCounts[ac] || 0) + 1;
  }

  const topStudents = topStudentsRaw
    .map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email,
      faculty: s.facultyAcronym || "Nador",
      approvedCount: s.documents.length,
      likes: s.documents.reduce((a, b) => a + b.likes, 0),
      downloads: s.documents.reduce((a, b) => a + b.downloads, 0),
    }))
    .filter((s) => s.approvedCount > 0)
    .sort((a, b) => b.approvedCount - a.approvedCount || b.downloads - a.downloads)
    .slice(0, 8);

  const tableDocs: AdminDocItem[] = documents.map((d) => ({
    id: d.id,
    title: d.title,
    type: d.type,
    fileUrl: d.fileUrl,
    status: d.status,
    authorName: d.author?.name ?? d.authorName,
    authorRole: d.author?.role ?? null,
    likes: d.likes,
    views: d.views,
    downloads: d.downloads,
    createdAt: d.createdAt.toISOString(),
    rejectionReason: d.rejectionReason,
    rejectedBy: d.rejectedBy,
    remarkReason: d.remarkReason,
    remarkBy: d.remarkBy,
    remarkAt: d.remarkAt?.toISOString() ?? null,
    subject: d.subject,
  }));

  return (
    <AdminSidebarLayout
      user={{ name: admin.name, email: admin.email }}
      pendingCount={pendingDocs.length}
      totalCount={documents.length}
      usersCount={roleCountsMap.PROFESSOR + roleCountsMap.STUDENT}
      mustChangePassword={admin.mustChangePassword}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
        {/* Top Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200/80">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>ApoDocs v1.0 — لوحة إدارة المنصة</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              نظرة عامة وإدارة المحتوى والحسابات
            </h1>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>إدارة الأساتذة والطلبة وكلمات المرور</span>
            </Link>
          </div>
        </div>

        {/* KPI Cards Row 1: Accounts + Pending + Published + Reactions + Downloads + Views */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-bold">إجمالي الحسابات</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{totalAccounts}</p>
            <p className="text-[11px] text-gray-500 mt-1">
              {roleCountsMap.PROFESSOR} أستاذ • {roleCountsMap.STUDENT} طالب
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-bold">الوثائق المنشورة</span>
              <FileText className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-700">{approvedDocs.length}</p>
            <p className="text-[11px] text-gray-500 mt-1">سلك الإجازة v1.0</p>
          </div>

          <div className="bg-white rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-amber-700 mb-1">
              <span className="text-[11px] font-bold">ملخصات قيد المراجعة</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-extrabold text-amber-700">{pendingDocs.length}</p>
            <p className="text-[11px] text-amber-800 mt-1">تنتظر قرار الإدارة</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-bold">إجمالي التحميلات</span>
              <Download className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{totalDownloads}</p>
            <p className="text-[11px] text-gray-500 mt-1">ملفات محملة</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-bold">إجمالي المشاهدات</span>
              <Eye className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{totalViews}</p>
            <p className="text-[11px] text-gray-500 mt-1">معاينة داخل التطبيق</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-gray-400 mb-1">
              <span className="text-[11px] font-bold">التفاعلات / الإعجابات</span>
              <Heart className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{totalLikes}</p>
            <p className="text-[11px] text-gray-500 mt-1">تقدير الطلبة</p>
          </div>
        </div>

        {/* Breakdown Row: By Document Type (6) & By Faculty (4) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs">
            <h2 className="text-sm font-extrabold text-gray-900 mb-3">
              توزيع الوثائق المنشورة حسب النوع
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {ALL_DOC_TYPES.map((dt) => {
                const meta = DOC_TYPE_META[dt];
                return (
                  <div
                    key={dt}
                    className={`p-3 rounded-2xl border ${meta.badgeBg} ${meta.badgeBorder} flex items-center justify-between`}
                  >
                    <div>
                      <p className={`text-xs font-extrabold ${meta.badgeText}`}>
                        {meta.labelFr}
                      </p>
                      <p className="text-[11px] text-gray-600">{meta.labelAr}</p>
                    </div>
                    <span className={`text-lg font-extrabold ${meta.badgeText}`}>
                      {typeCounts[dt] || 0}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs">
            <h2 className="text-sm font-extrabold text-gray-900 mb-3">
              توزيع الوثائق المنشورة حسب الكلية
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ALLOWED_FACULTY_ACRONYMS.map((fac) => (
                <div
                  key={fac}
                  className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 text-center"
                >
                  <p className="text-xs font-extrabold text-blue-700">{fac}</p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-1">
                    {facultyCounts[fac] || 0}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Pending Student Summaries Fast Queue */}
        {pendingDocs.length > 0 && (
          <div className="bg-amber-50/70 rounded-3xl border-2 border-amber-200 p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-amber-900">
                <Clock className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-extrabold">
                  قائمة مراجعة ملخصات الطلبة المعلقة ({pendingDocs.length})
                </h2>
              </div>
              <span className="text-xs font-semibold text-amber-800">
                لا يُنشر أي ملخص طالب قبل اعتماد الإدارة
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingDocs.slice(0, 6).map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white rounded-2xl border border-amber-200 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 truncate">{doc.title}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                      {doc.author?.name || doc.authorName} •{" "}
                      {doc.faculty || doc.subject?.department?.faculty?.acronym} •{" "}
                      {doc.subject?.name} (S{doc.subject?.semester})
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`/api/documents/${doc.id}/download?inline=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700"
                    >
                      فحص
                    </a>
                    <ApproveButton documentId={doc.id} documentTitle={doc.title} />
                    <RejectButton documentId={doc.id} documentTitle={doc.title} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Documents Full Table */}
        <AdminDocumentsTable
          documents={tableDocs}
          visibleFaculties={faculties}
          initialStatusFilter="ALL"
        />

        {/* Top-Contributing Students Leaderboard & Public Remarks */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-5 h-5 text-amber-500" />
              <h2 className="text-base font-extrabold text-gray-900">
                الطلبة الأكثر مساهمة (Top-Contributing Students)
              </h2>
            </div>

            {topStudents.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">
                لم تُنشر ملخصات طلبة بعد. ستظهر هنا قائمة الطلبة المتفوقين في المساهمة لدعم التحفيز والتكريم مستقبلاً.
              </p>
            ) : (
              <div className="space-y-2.5">
                {topStudents.map((st, idx) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-2xl bg-gray-50 border border-gray-200/80 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 truncate">{st.name}</p>
                        <p className="text-[11px] text-gray-500 truncate" dir="ltr">
                          {st.faculty} • {st.email}
                        </p>
                      </div>
                    </div>
                    <div className="text-left text-[11px] font-bold shrink-0">
                      <span className="text-emerald-700 block">{st.approvedCount} ملخص معتمد</span>
                      <span className="text-gray-500">
                        {st.downloads} تحميل • {st.likes} إعجاب
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquareWarning className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-extrabold text-gray-900">
                ملاحظات وتبليغات الطلبة ({remarks.length})
              </h2>
            </div>

            {remarks.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">
                لا توجد ملاحظات مفتوحة حالياً.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {remarks.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900">
                        {r.document?.title || r.searchContext || "ملاحظة عامة"}
                      </p>
                      <p className="text-gray-700 mt-0.5">{r.reason}</p>
                    </div>
                    <DismissRemarkButton remarkId={r.id} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Deletions & Security Audit Logs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs">
            <div className="flex items-center gap-2 mb-4">
              <Trash2 className="w-5 h-5 text-red-500" />
              <h2 className="text-base font-extrabold text-gray-900">سجل الحذف الأخير</h2>
            </div>
            {deletions.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-4">لا توجد عمليات حذف.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                {deletions.map((d) => (
                  <div key={d.id} className="p-2.5 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="font-bold text-gray-900">
                      {d.title} ({d.faculty})
                    </p>
                    <p className="text-gray-600">{d.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-2xs">
            <div className="flex items-center gap-2 mb-4">
              <GraduationCap className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-extrabold text-gray-900">
                سجل التدقيق الأمني (Audit Log)
              </h2>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs" dir="ltr">
              {securityLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-blue-700">{log.eventType}</span>
                    {log.actorLabel && (
                      <span className="text-gray-500 ml-2">({log.actorLabel})</span>
                    )}
                    {log.details && <p className="text-gray-600 truncate">{log.details}</p>}
                  </div>
                  <span className="text-[10px] text-gray-400 shrink-0">
                    {log.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminSidebarLayout>
  );
}
