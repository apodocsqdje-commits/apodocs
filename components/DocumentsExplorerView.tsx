"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DocumentFilter from "./DocumentFilter";
import DocumentCard, { DocumentCardItem } from "./DocumentCard";
import DocumentPreviewModal, { PreviewDocumentData } from "./DocumentPreviewModal";
import Pagination from "./Pagination";
import PublicRemarkButton from "./PublicRemarkButton";
import DocTypeFilterTabs from "./DocTypeFilterTabs";
import { useFilterNavigation } from "@/hooks/useFilterNavigation";
import { FACULTY_CARDS_META } from "@/lib/appConfig";
import { useI18n } from "@/lib/i18nContext";

interface DocumentsExplorerViewProps {
  documents: DocumentCardItem[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  hasFiltersApplied: boolean;
  searchSummary?: string | null;
}

export default function DocumentsExplorerView({
  documents,
  totalCount,
  currentPage,
  totalPages,
  pageSize,
  hasFiltersApplied,
  searchSummary = null,
}: DocumentsExplorerViewProps) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const { updateFilters } = useFilterNavigation();

  const activeFaculty = (searchParams.get("faculty") || "").toUpperCase();
  const activeType = (searchParams.get("type") || "").toUpperCase();

  // Single shared modal state – avoids mounting N modals in the DOM
  const [previewDoc, setPreviewDoc] = useState<PreviewDocumentData | null>(null);

  const handleFacultyCardClick = (facultyId: string) => {
    const nextFaculty = activeFaculty === facultyId ? null : facultyId;
    updateFilters(
      {
        faculty: nextFaculty,
        filiere: null,
        semester: null,
        module: null,
      },
      { immediate: true }
    );
  };

  const handleTypeTabClick = (typeCode: string) => {
    updateFilters(
      {
        type: typeCode || null,
      },
      { immediate: true }
    );
  };

  return (
    <main className="flex-1 py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Section (icon-free, typography-first) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-7 pb-6 border-b border-slate-200/80">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-blue-700 mb-1.5">
            {t("documents.explorer_pill", "المستودع الأكاديمي للناظور")}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {t("documents.explorer_title", "مستكشف المستندات الأكاديمية")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t(
              "documents.explorer_subtitle",
              "تصفح، وابحث، وحمّل المحاضرات والامتحانات المعتمدة لمختلف كليات الناظور."
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/upload"
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors select-none"
          >
            {t("upload.submit_btn", "رفع / نشر وثيقة")}
          </Link>
        </div>
      </div>

      {/* Evenly Spaced Faculty Filter Cards (FEGN, FLLAN, FSAN, FSJPN) — Zero decorative icons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        {FACULTY_CARDS_META.map((fac) => {
          const isSelected = activeFaculty === fac.id;
          return (
            <button
              key={fac.id}
              type="button"
              onClick={() => handleFacultyCardClick(fac.id)}
              aria-pressed={isSelected}
              className={`text-start p-4 rounded-2xl border transition-all cursor-pointer select-none flex flex-col justify-between gap-2 ${
                isSelected
                  ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                  : "bg-white/95 text-slate-900 border-slate-200/90 hover:border-slate-400 hover:shadow-xs"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  dir="ltr"
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide border ${
                    isSelected
                      ? "bg-white/15 text-white border-white/25"
                      : fac.badgeClass
                  }`}
                >
                  {fac.acronym}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    isSelected ? "text-blue-200" : "text-slate-400"
                  }`}
                >
                  {isSelected ? "محدد" : "تصفية"}
                </span>
              </div>
              <div>
                <p
                  className={`text-xs font-bold leading-snug font-arabic ${
                    isSelected ? "text-white" : "text-slate-900"
                  }`}
                >
                  {fac.nameAr}
                </p>
                <p
                  dir="ltr"
                  className={`text-[11px] mt-1 leading-snug text-start ${
                    isSelected ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {fac.nameFr}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Document Type Filter Tabs */}
      <div className="mb-7 pb-4 border-b border-slate-200/70 overflow-x-auto">
        <DocTypeFilterTabs
          activeType={activeType}
          onSelectType={handleTypeTabClick}
        />
      </div>

      {/* Main Layout with Sticky Filter Sidebar and Results Grid */}
      <div className="flex flex-col lg:flex-row items-start gap-8">
        <DocumentFilter />

        <div className="flex-1 w-full min-w-0">
          <div id="documents-results-top" className="scroll-mt-24" />

          {/* Results Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2">
            <p className="text-xs sm:text-sm font-semibold text-slate-700">
              {t("filter.found_prefix", "تم العثور على")}{" "}
              <span className="text-blue-700 font-bold tabular-nums">{totalCount}</span>{" "}
              {t("filter.found_suffix", "وثيقة معتمدة")}
              {totalPages > 1 && (
                <span className="text-slate-400 font-normal">
                  {" "}
                  •{" "}
                  {t("pagination.page_info", `الصفحة ${currentPage} من ${totalPages}`)
                    .replace("{current}", String(currentPage))
                    .replace("{total}", String(totalPages))}
                </span>
              )}
              {hasFiltersApplied && (
                <span className="text-slate-400 font-normal">
                  {" "}
                  {t("filter.filtered", "(مفلترة)")}
                </span>
              )}
            </p>

            <div className="flex items-center gap-2.5 flex-wrap">
              <PublicRemarkButton searchContext={searchSummary} variant="text" />

              {hasFiltersApplied && (
                <Link
                  href="/documents"
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  {t("filter.reset", "إعادة ضبط الفلاتر")}
                </Link>
              )}
            </div>
          </div>

          {/* Empty States (icon-free) */}
          {documents.length === 0 ? (
            <div className="bg-white/95 rounded-2xl border border-slate-200 p-12 text-center shadow-2xs my-4">
              {hasFiltersApplied ? (
                <>
                  <h2 className="text-lg font-bold text-slate-900 mb-1">
                    {t("documents.no_results_title", "لم يتم العثور على وثائق تطابق بحثك")}
                  </h2>
                  <p className="text-sm text-slate-500 mb-6 max-w-sm mx-auto">
                    {t(
                      "documents.no_results_desc",
                      "جرب تعديل أو إلغاء بعض الفلاتر للعثور على المحتوى المطلوب."
                    )}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Link
                      href="/documents"
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold transition select-none"
                    >
                      {t("filter.reset", "إعادة ضبط الفلاتر")}
                    </Link>

                    <PublicRemarkButton searchContext={searchSummary} variant="text" />
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-bold text-slate-900 mb-1">
                    {t("documents.no_uploads_yet", "لا توجد مستندات منشورة حالياً")}
                  </h2>
                  <p className="text-sm text-slate-500 mb-6">
                    {t(
                      "documents.no_uploads_desc",
                      "كن أول من يشارك درساً أو امتحاناً في مسلكك لمساعدة زملائك في كليات الناظور!"
                    )}
                  </p>
                  <Link
                    href="/upload"
                    className="inline-flex items-center px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-sm font-semibold transition select-none"
                  >
                    {t("upload.submit_btn", "رفع مستند")}
                  </Link>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {documents.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    document={doc}
                    onPreview={setPreviewDoc}
                  />
                ))}
              </div>

              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalCount={totalCount}
                pageSize={pageSize}
              />
            </>
          )}
        </div>
      </div>

      <DocumentPreviewModal
        document={previewDoc}
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
      />
    </main>
  );
}
