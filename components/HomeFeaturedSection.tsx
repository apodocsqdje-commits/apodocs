"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import DocumentCard, { DocumentCardItem } from "./DocumentCard";
import DocumentPreviewModal, { PreviewDocumentData } from "./DocumentPreviewModal";
import DocTypeFilterTabs from "./DocTypeFilterTabs";
import { useI18n } from "@/lib/i18nContext";

interface HomeFeaturedSectionProps {
  documents: DocumentCardItem[];
  totalCount: number;
}

export default function HomeFeaturedSection({
  documents,
  totalCount,
}: HomeFeaturedSectionProps) {
  const { t } = useI18n();
  const [activeType, setActiveType] = useState<string>("");
  const [previewDoc, setPreviewDoc] = useState<PreviewDocumentData | null>(null);

  const visibleDocuments = useMemo(() => {
    const filtered = activeType
      ? documents.filter((doc) => doc.type === activeType)
      : documents;
    return filtered.slice(0, 6);
  }, [documents, activeType]);

  const exploreHref = activeType
    ? `/documents?type=${encodeURIComponent(activeType)}`
    : "/documents";

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 pt-10 border-t border-slate-200/80">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-white/90 text-slate-700 text-xs font-semibold mb-2 border border-slate-200/90 shadow-2xs">
            {t("hero.popular_resources", "الفهرس الأكاديمي")}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {t("hero.recent_docs", "الوثائق والملخصات المعتمدة")}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {t(
              "hero.recent_desc",
              "محاضرات الأساتذة الموثّقين وملخصات الطلبة المعتمدة مرتبة حسب نوع الوثيقة"
            )}
          </p>
        </div>

        <Link
          href={exploreHref}
          className="text-xs sm:text-sm font-semibold text-blue-700 hover:text-blue-900 hover:underline self-start sm:self-auto"
        >
          {t("hero.explore_directory", "عرض الكل في المستكشف")} ({totalCount})
        </Link>
      </div>

      {/* Document Type Filter Tabs */}
      <div className="mb-6 overflow-x-auto pb-1">
        <DocTypeFilterTabs activeType={activeType} onSelectType={setActiveType} />
      </div>

      {visibleDocuments.length === 0 ? (
        <div className="bg-white/95 rounded-2xl border border-slate-200/90 p-10 text-center shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 mb-1">
            {t("hero.no_docs_title", "لا توجد مستندات منشورة حالياً")}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto mb-4">
            {activeType
              ? t(
                  "documents.no_results_desc",
                  "جرب تصفح كافة النتائج لهذا النوع في مستكشف المستندات."
                )
              : t(
                  "hero.no_docs_desc",
                  "كن أول من يشارك درساً أو امتحاناً في مسلكك وساعد زملاءك بالناظور!"
                )}
          </p>
          <Link
            href={activeType ? exploreHref : "/upload"}
            className="inline-block px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs transition"
          >
            {activeType
              ? t("hero.explore_directory", "عرض الكل في المستكشف")
              : t("hero.upload_first", "رفع أول مستند")}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleDocuments.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onPreview={setPreviewDoc}
            />
          ))}
        </div>
      )}

      {/* Instant Preview Modal */}
      <DocumentPreviewModal
        document={previewDoc}
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
      />
    </section>
  );
}
