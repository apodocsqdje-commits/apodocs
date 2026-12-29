"use client";

import Link from "next/link";
import LikeButton from "./LikeButton";
import PublicRemarkButton from "./PublicRemarkButton";
import { PreviewDocumentData } from "./DocumentPreviewModal";
import { useI18n } from "@/lib/i18nContext";
import { formatFileSize } from "@/lib/appConfig";
import { DOC_TYPE_META, type CanonicalDocType } from "@/lib/docTypes";

export type DocumentCardItem = {
  id: string;
  title: string;
  type: string;
  fileUrl: string;
  fileSizeBytes?: number | null;
  status: string;
  authorName?: string | null;
  authorRole?: string | null;
  rejectionReason?: string | null;
  rejectedBy?: string | null;
  likes?: number;
  views?: number;
  downloads?: number;
  createdAt: string | Date;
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

interface DocumentCardProps {
  document: DocumentCardItem;
  compact?: boolean;
  onPreview?: (data: PreviewDocumentData) => void;
}

export default function DocumentCard({
  document,
  compact = false,
  onPreview,
}: DocumentCardProps) {
  void compact;
  const { t } = useI18n();

  const meta =
    DOC_TYPE_META[document.type as CanonicalDocType] || DOC_TYPE_META.COURSE;
  const typeLabel = t(meta.labelKey, meta.labelFr);
  const faculty = document.subject?.department?.faculty;
  const department = document.subject?.department;
  const subject = document.subject;

  const isPdf =
    /\.pdf($|\?)/i.test(document.fileUrl) || document.fileUrl.includes("/raw/upload/");
  const formattedSize = formatFileSize(document.fileSizeBytes);
  const fileBadgeText = isPdf
    ? formattedSize
      ? `PDF • ${formattedSize}`
      : "PDF"
    : formattedSize || "FILE";

  const isProfessor = document.authorRole === "PROFESSOR";
  const isAdmin = document.authorRole === "ADMIN";
  const isApprovedSummary = document.type === "SUMMARY";
  const displayAuthor =
    document.authorName || t("card.default_author", "طالب");

  const attributionBadge = isProfessor
    ? {
        label: `${t("card.verified_professor", "أستاذ موثّق")} • ${displayAuthor}`,
        style: "bg-blue-50 text-blue-800 border-blue-200/80",
      }
    : isAdmin
      ? {
          label: `${t("card.official_doc", "نشر رسمي")} • ${displayAuthor}`,
          style: "bg-slate-100 text-slate-800 border-slate-200/80",
        }
      : isApprovedSummary
        ? {
            label: `${t("card.approved_student_summary", "ملخص طالب معتمد")} • ${displayAuthor}`,
            style: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
          }
        : {
            label: `${t("card.community_doc", "مساهمة معتمدة")} • ${displayAuthor}`,
            style: "bg-slate-50 text-slate-700 border-slate-200/80",
          };

  const previewData: PreviewDocumentData = {
    id: document.id,
    title: document.title,
    type: document.type,
    fileUrl: document.fileUrl,
    status: document.status,
    authorName: document.authorName,
    authorRole: document.authorRole,
    likes: document.likes || 0,
    views: document.views || 0,
    downloads: document.downloads || 0,
    createdAt: document.createdAt,
    facultyAcronym: faculty?.acronym,
    departmentName: department?.name,
    subjectName: subject?.name,
    semester: subject?.semester,
  };

  const handlePreview = () => onPreview?.(previewData);

  return (
    <article className="bg-white/95 rounded-2xl border border-slate-200/90 hover:border-slate-400 hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between gap-4">
      {/* Top Typography Metadata */}
      <div>
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          {/* Faculty / Field / Semester Tag */}
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 flex-wrap min-w-0">
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold border border-slate-200/80"
            >
              {faculty?.acronym || "UMP"}
            </span>
            {department?.name && (
              <span className="truncate max-w-[155px] font-medium" title={department.name}>
                {department.name}
              </span>
            )}
            {subject?.semester && (
              <span
                dir="ltr"
                className="px-1.5 py-0.5 rounded bg-slate-50 text-slate-700 font-bold border border-slate-200/80"
              >
                S{subject.semester}
              </span>
            )}
          </div>

          {/* Type Badge + File Size (PDF) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
            >
              {typeLabel}
            </span>
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded-md bg-slate-50 text-slate-600 border border-slate-200/80 text-[10px] font-bold tracking-wide"
            >
              {fileBadgeText}
            </span>
          </div>
        </div>

        {/* Document Title */}
        <h2 className="text-base font-bold text-slate-900 leading-snug line-clamp-2 mb-1.5">
          <Link
            href={`/documents/${document.id}`}
            title={document.title}
            className="hover:text-blue-700 transition-colors"
          >
            {document.title}
          </Link>
        </h2>

        {/* Subject / Module Name */}
        {subject?.name && (
          <p className="text-xs font-medium text-slate-600 truncate mb-3" title={subject.name}>
            {subject.name}
          </p>
        )}

        {/* Verified Professor or Approved Student Summary Badge */}
        <div className="flex items-center flex-wrap gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-[11px] font-semibold max-w-full truncate ${attributionBadge.style}`}
            title={attributionBadge.label}
          >
            <span className="truncate">{attributionBadge.label}</span>
          </span>
        </div>
      </div>

      {/* Bottom Engagement Counters & Action Row */}
      <div className="pt-3.5 border-t border-slate-100 flex flex-col gap-3 mt-auto">
        {/* Engagement Counters */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <strong className="font-bold text-slate-700 tabular-nums">
                {document.views ?? 0}
              </strong>{" "}
              {t("card.views_unit", "مشاهدة")}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              •
            </span>
            <span>
              <strong className="font-bold text-slate-700 tabular-nums">
                {document.downloads ?? 0}
              </strong>{" "}
              {t("card.downloads_unit", "تحميل")}
            </span>
          </div>

          <LikeButton
            documentId={document.id}
            initialLikes={document.likes || 0}
            showIcon={false}
          />
        </div>

        {/* Clean Icon-Free Action Row */}
        <div className="flex items-center justify-between gap-2">
          <a
            href={`/api/documents/${document.id}/download`}
            download
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-xs font-bold transition cursor-pointer select-none whitespace-nowrap"
          >
            {t("card.download_pdf", "تحميل PDF")}
          </a>

          <div className="flex items-center gap-1.5">
            {onPreview && (
              <button
                type="button"
                onClick={handlePreview}
                className="px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/90 text-xs font-semibold transition cursor-pointer select-none"
              >
                {t("card.quick_preview", "معاينة")}
              </button>
            )}

            <Link
              href={`/documents/${document.id}`}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-semibold transition select-none"
            >
              {t("card.details", "التفاصيل")}
            </Link>

            <PublicRemarkButton
              documentId={document.id}
              documentTitle={document.title}
              variant="text"
            />
          </div>
        </div>
      </div>
    </article>
  );
}
