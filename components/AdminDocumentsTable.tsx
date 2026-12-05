"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  ExternalLink,
  Calendar,
  User,
  Eye,
  CheckCircle2,
  Clock,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Heart,
  Download,
  XCircle,
  Trash2,
  CheckSquare,
  Square,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { ALL_DOC_TYPES, DOC_TYPE_META } from "@/lib/docTypes";
import ApproveButton from "./ApproveButton";
import RejectButton from "./RejectButton";
import DeleteButton from "./DeleteButton";
import ModerationReasonModal from "./ModerationReasonModal";
import { DismissRemarkButton } from "./SuperAdminRemarkActions";
import DocumentPreviewModal, { type PreviewDocumentData } from "./DocumentPreviewModal";
import {
  bulkApproveDocuments,
  bulkRejectDocuments,
  bulkDeleteDocuments,
} from "@/actions/bulkActions";
import { recordAdminCsvExportAction } from "@/actions/flagAction";
import { sanitizeCsvCell } from "@/lib/validation";

export type AdminDocItem = {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  status: string;
  authorName?: string | null;
  authorRole?: string | null;
  likes: number;
  views: number;
  downloads: number;
  createdAt: string | Date;
  rejectionReason?: string | null;
  rejectedBy?: string | null;
  remarkReason?: string | null;
  remarkBy?: string | null;
  remarkAt?: string | Date | null;
  subject?: {
    name: string;
    semester: number;
    department?: {
      name: string;
      faculty?: {
        name: string;
        acronym: string;
      } | null;
    } | null;
  } | null;
};

interface FacultySummary {
  id: string;
  name: string;
  acronym: string;
}

interface AdminDocumentsTableProps {
  documents: AdminDocItem[];
  visibleFaculties: FacultySummary[];
  initialStatusFilter?: "ALL" | "PENDING" | "APPROVED" | "REJECTED";
}

function formatDocumentDate(date: Date | string): string {
  try {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch {
    return "N/A";
  }
}

export default function AdminDocumentsTable({
  documents,
  visibleFaculties,
  initialStatusFilter = "ALL",
}: AdminDocumentsTableProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PENDING" | "APPROVED" | "REJECTED"
  >(initialStatusFilter);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [facultyFilter, setFacultyFilter] = useState<string>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [bulkReasonMode, setBulkReasonMode] = useState<"reject" | "delete" | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocumentData | null>(null);

  const itemsPerPage = 15;

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== "ALL" && doc.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && doc.type !== typeFilter) return false;
      const docFac = doc.subject?.department?.faculty?.acronym || "";
      if (facultyFilter !== "ALL" && docFac !== facultyFilter) return false;

      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        (doc.authorName || "").toLowerCase().includes(q) ||
        (doc.subject?.name || "").toLowerCase().includes(q) ||
        (doc.subject?.department?.name || "").toLowerCase().includes(q) ||
        docFac.toLowerCase().includes(q)
      );
    });
  }, [documents, searchQuery, statusFilter, typeFilter, facultyFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDocs.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pageDocs = filteredDocs.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  );

  const allOnPageSelected =
    pageDocs.length > 0 && pageDocs.every((d) => selectedIds.has(d.id));

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        for (const d of pageDocs) next.delete(d.id);
      } else {
        for (const d of pageDocs) next.add(d.id);
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkApprove = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if (!window.confirm(`تأكيد اعتماد ${ids.length} وثيقة ونشرها في الفهرس؟`)) return;
    setIsBulkLoading(true);
    try {
      const res = await bulkApproveDocuments(ids);
      if (!res.success) alert(res.error);
      else {
        setSelectedIds(new Set());
        router.refresh();
      }
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleBulkReasonConfirm = async (reason: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || !bulkReasonMode) return;
    setIsBulkLoading(true);
    try {
      const res =
        bulkReasonMode === "reject"
          ? await bulkRejectDocuments(ids, reason)
          : await bulkDeleteDocuments(
              ids.map((id) => ({ id })),
              reason
            );
      if (!res.success) alert(res.error);
      else {
        setSelectedIds(new Set());
        setBulkReasonMode(null);
        router.refresh();
      }
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "ID",
      "Title",
      "Type",
      "Status",
      "Faculty",
      "Filiere",
      "Module",
      "Semester",
      "Author",
      "AuthorRole",
      "Likes",
      "Downloads",
      "Views",
      "CreatedAt",
    ];
    const rows = filteredDocs.map((d) =>
      [
        sanitizeCsvCell(d.id),
        sanitizeCsvCell(d.title),
        sanitizeCsvCell(d.type),
        sanitizeCsvCell(d.status),
        sanitizeCsvCell(d.subject?.department?.faculty?.acronym || ""),
        sanitizeCsvCell(d.subject?.department?.name || ""),
        sanitizeCsvCell(d.subject?.name || ""),
        sanitizeCsvCell(d.subject?.semester ? `S${d.subject.semester}` : ""),
        sanitizeCsvCell(d.authorName || ""),
        sanitizeCsvCell(d.authorRole || ""),
        sanitizeCsvCell(d.likes),
        sanitizeCsvCell(d.downloads),
        sanitizeCsvCell(d.views),
        sanitizeCsvCell(formatDocumentDate(d.createdAt)),
      ].join(",")
    );

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `apodocs-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    void recordAdminCsvExportAction(filteredDocs.length);
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xs overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-gray-100 space-y-3 bg-gray-50/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="بحث بالعنوان، الأستاذ/الطالب، المادة، الكلية..."
              className="w-full pr-10 pl-9 py-2 text-xs sm:text-sm bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 -translate-y-1/2 left-2.5 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "ALL" | "PENDING" | "APPROVED" | "REJECTED");
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs font-bold bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">جميع الحالات</option>
              <option value="PENDING">قيد المراجعة (ملخصات)</option>
              <option value="APPROVED">منشورة ومعتمدة</option>
              <option value="REJECTED">مرفوضة</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs font-bold bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">كل الأنواع</option>
              {ALL_DOC_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {DOC_TYPE_META[dt].labelFr} ({DOC_TYPE_META[dt].labelAr})
                </option>
              ))}
            </select>

            <select
              value={facultyFilter}
              onChange={(e) => {
                setFacultyFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs font-bold bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">كل الكليات</option>
              {visibleFaculties.map((f) => (
                <option key={f.id} value={f.acronym}>
                  {f.acronym}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {selectedIds.size > 0 && (
          <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-blue-900">
              {selectedIds.size} وثيقة محددة
            </span>
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                disabled={isBulkLoading}
                onClick={() => void handleBulkApprove()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                {isBulkLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>اعتماد المحدد</span>
              </button>

              <button
                type="button"
                disabled={isBulkLoading}
                onClick={() => setBulkReasonMode("reject")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>رفض المحدد</span>
              </button>

              <button
                type="button"
                disabled={isBulkLoading}
                onClick={() => setBulkReasonMode("delete")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف المحدد</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-600 cursor-pointer"
              >
                إلغاء التحديد
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-500 uppercase">
              <th className="p-3 w-10 text-center">
                <button
                  type="button"
                  onClick={toggleSelectAllOnPage}
                  className="text-gray-500 hover:text-blue-600 cursor-pointer"
                  aria-label="تحديد الكل"
                >
                  {allOnPageSelected ? (
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
              </th>
              <th className="p-3">الوثيقة والمسار</th>
              <th className="p-3">الناشر</th>
              <th className="p-3">النوع / الحالة</th>
              <th className="p-3">التفاعل</th>
              <th className="p-3 text-left">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-xs">
            {pageDocs.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-gray-500">
                  <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                  <p className="font-semibold">لا توجد وثائق مطابقة للبحث أو التصفية الحالية.</p>
                </td>
              </tr>
            ) : (
              pageDocs.map((doc) => {
                const isSelected = selectedIds.has(doc.id);
                const typeMeta =
                  DOC_TYPE_META[doc.type as keyof typeof DOC_TYPE_META] || DOC_TYPE_META.COURSE;
                const facAcronym = doc.subject?.department?.faculty?.acronym || "N/A";
                return (
                  <tr
                    key={doc.id}
                    className={`hover:bg-blue-50/30 transition ${
                      isSelected ? "bg-blue-50/50" : ""
                    }`}
                  >
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => toggleSelectOne(doc.id)}
                        className="text-gray-400 hover:text-blue-600 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>

                    <td className="p-3 max-w-xs">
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
                            authorRole: doc.authorRole,
                            rejectionReason: doc.rejectionReason,
                            rejectedBy: doc.rejectedBy,
                            remarkReason: doc.remarkReason,
                            remarkBy: doc.remarkBy,
                            likes: doc.likes,
                            views: doc.views,
                            downloads: doc.downloads,
                            createdAt: doc.createdAt,
                            facultyAcronym: facAcronym,
                            departmentName: doc.subject?.department?.name,
                            subjectName: doc.subject?.name,
                            semester: doc.subject?.semester,
                          })
                        }
                        className="font-bold text-gray-900 hover:text-blue-600 text-right line-clamp-1 cursor-pointer"
                      >
                        {doc.title}
                      </button>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1 text-[11px] text-gray-500">
                        <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-bold">
                          {facAcronym}
                        </span>
                        <span className="truncate max-w-[180px]">
                          {doc.subject?.name} • S{doc.subject?.semester}
                        </span>
                        <span className="inline-flex items-center gap-1 text-gray-400">
                          <Calendar className="w-3 h-3" />
                          {formatDocumentDate(doc.createdAt)}
                        </span>
                      </div>
                      {(doc.rejectionReason || doc.remarkReason) && (
                        <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] text-amber-800">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[220px]">
                            {doc.rejectionReason || doc.remarkReason}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-gray-800">
                        <User className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{doc.authorName || "مساهم"}</span>
                      </div>
                      {doc.authorRole && (
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            doc.authorRole === "PROFESSOR"
                              ? "bg-blue-50 text-blue-700"
                              : doc.authorRole === "STUDENT"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {doc.authorRole === "PROFESSOR"
                            ? "أستاذ"
                            : doc.authorRole === "STUDENT"
                              ? "طالب"
                              : "إدارة"}
                        </span>
                      )}
                    </td>

                    <td className="p-3 space-y-1">
                      <div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${typeMeta.badgeBg} ${typeMeta.badgeText} ${typeMeta.badgeBorder}`}
                        >
                          {typeMeta.labelFr}
                        </span>
                      </div>
                      <div>
                        {doc.status === "APPROVED" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>منشور</span>
                          </span>
                        )}
                        {doc.status === "PENDING" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3" />
                            <span>معلق</span>
                          </span>
                        )}
                        {doc.status === "REJECTED" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                            <XCircle className="w-3 h-3" />
                            <span>مرفوض</span>
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3 text-[11px] text-gray-600">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3 text-rose-500" />
                          {doc.likes}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Download className="w-3 h-3 text-blue-500" />
                          {doc.downloads}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3 h-3 text-indigo-500" />
                          {doc.views}
                        </span>
                      </div>
                    </td>

                    <td className="p-3 text-left">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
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
                              authorRole: doc.authorRole,
                              rejectionReason: doc.rejectionReason,
                              rejectedBy: doc.rejectedBy,
                              remarkReason: doc.remarkReason,
                              remarkBy: doc.remarkBy,
                              likes: doc.likes,
                              views: doc.views,
                              downloads: doc.downloads,
                              createdAt: doc.createdAt,
                              facultyAcronym: facAcronym,
                              departmentName: doc.subject?.department?.name,
                              subjectName: doc.subject?.name,
                              semester: doc.subject?.semester,
                            })
                          }
                          className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
                          title="معاينة PDF"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <a
                          href={`/api/documents/${doc.id}/download?inline=1`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700"
                          title="فتح مباشر"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>

                        {doc.status !== "APPROVED" && (
                          <ApproveButton
                            documentId={doc.id}
                            documentTitle={doc.title}
                            onSuccess={() => router.refresh()}
                          />
                        )}

                        {doc.status !== "REJECTED" && (
                          <RejectButton
                            documentId={doc.id}
                            documentTitle={doc.title}
                            onSuccess={() => router.refresh()}
                          />
                        )}

                        {doc.remarkReason && (
                          <DismissRemarkButton
                            documentId={doc.id}
                            onSuccess={() => router.refresh()}
                          />
                        )}

                        <DeleteButton
                          documentId={doc.id}
                          documentUrl={doc.fileUrl}
                          documentTitle={doc.title}
                          onSuccess={() => router.refresh()}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50/40 flex items-center justify-between text-xs">
          <span className="text-gray-500 font-semibold">
            صفحة {safePage} من {totalPages} ({filteredDocs.length} وثيقة)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-gray-200 bg-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-gray-200 bg-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <DocumentPreviewModal
        document={previewDoc}
        isOpen={Boolean(previewDoc)}
        onClose={() => {
          setPreviewDoc(null);
          router.refresh();
        }}
        isAdmin
      />

      {bulkReasonMode && (
        <ModerationReasonModal
          isOpen
          mode={bulkReasonMode}
          onCancel={() => setBulkReasonMode(null)}
          onConfirm={handleBulkReasonConfirm}
          title={
            bulkReasonMode === "reject"
              ? `رفض ${selectedIds.size} وثيقة`
              : `حذف ${selectedIds.size} وثيقة`
          }
          subtitle="يرجى تحديد السبب للمتابعة."
          confirmLabel={bulkReasonMode === "reject" ? "تأكيد الرفض" : "تأكيد الحذف"}
          isLoading={isBulkLoading}
          presetReasons={
            bulkReasonMode === "reject"
              ? [
                  "ملخص غير مقروء أو منقوص",
                  "صنف غير مسموح به للطلبة (دروس/امتحانات)",
                  "ملف مكرر مسبقاً",
                ]
              : ["محتوى مخالف", "ملف تالف", "طلب إزالة"]
          }
        />
      )}
    </div>
  );
}
