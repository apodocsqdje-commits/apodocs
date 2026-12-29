"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18nContext";

export interface FacultyItemData {
  id: string;
  acronym: string;
  name: string;
  nameAr: string;
  officialUrl: string;
  entUrl: string;
  badgeColor: string;
  borderColor: string;
  description: string;
  specialties: string[];
  docCount: number;
  totalFilieres: number;
  totalModules: number;
}

interface FacultiesDirectoryViewProps {
  facultiesData: FacultyItemData[];
}

export default function FacultiesDirectoryView({
  facultiesData,
}: FacultiesDirectoryViewProps) {
  const { t } = useI18n();

  return (
    <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Page Header (icon-free, typography-first) */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/95 border border-slate-200/90 text-slate-700 text-xs font-semibold mb-4 shadow-2xs">
          {t("faculties.badge", "جامعة محمد الأول • إقليم الناظور")}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {t("faculties.title", "الكليات الأربع بالناظور")}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
          {t(
            "faculties.subtitle",
            "تعرف على كليات القطب الجامعي بالناظور (FEGN, FLLAN, FSAN, FSJPN) وروابط منصاتها الرسمية والوثائق المعتمدة."
          )}
        </p>
      </div>

      {/* Faculties Grid (Zero decorative icons) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-14">
        {facultiesData.map((faculty) => (
          <article
            key={faculty.id}
            className={`bg-white/95 rounded-3xl border border-slate-200/90 ${faculty.borderColor} hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col justify-between`}
          >
            <div className="p-6 sm:p-7 border-b border-slate-100">
              <div className="flex items-center justify-between gap-3 mb-4">
                <span
                  dir="ltr"
                  className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold border ${faculty.badgeColor}`}
                >
                  {faculty.acronym}
                </span>

                <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200/80">
                  Université Mohammed Premier
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight font-arabic">
                {faculty.nameAr}
              </h2>
              <p dir="ltr" className="text-sm font-semibold text-slate-600 mt-1 text-start">
                {faculty.name}
              </p>

              <p dir="ltr" className="text-xs sm:text-sm text-slate-500 mt-3 leading-relaxed text-start">
                {faculty.description}
              </p>

              {/* Quick Stats */}
              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-3 text-center">
                <div className="bg-slate-50/80 rounded-xl p-2.5 border border-slate-200/60">
                  <span className="block text-base sm:text-lg font-bold text-slate-900 tabular-nums">
                    {faculty.totalFilieres}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {t("filter.filiere", "الشعبة / المسلك")}
                  </span>
                </div>
                <div className="bg-slate-50/80 rounded-xl p-2.5 border border-slate-200/60">
                  <span className="block text-base sm:text-lg font-bold text-slate-900 tabular-nums">
                    {faculty.totalModules}+
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {t("filter.module", "المواد")}
                  </span>
                </div>
                <div className="bg-slate-50/80 rounded-xl p-2.5 border border-slate-200/60">
                  <span className="block text-base sm:text-lg font-bold text-blue-700 tabular-nums">
                    {faculty.docCount}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {t("hero.stats_docs", "وثيقة معتمدة")}
                  </span>
                </div>
              </div>
            </div>

            {/* Specialties & Links */}
            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  {t("faculties.specialties", "الشعب والتخصصات الرئيسية")}
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-600" dir="ltr">
                  {faculty.specialties.map((spec, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-start">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0" />
                      <span className="leading-snug">{spec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <a
                    href={faculty.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-none text-center px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-200 transition select-none"
                  >
                    {t("faculties.official_portal", "البوابة الرسمية")}
                  </a>

                  <a
                    href={faculty.entUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-none text-center px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition select-none"
                  >
                    {t("faculties.ent_portal", "فضاء الطالب ENT")}
                  </a>
                </div>

                <Link
                  href={`/documents?faculty=${faculty.id}`}
                  className="text-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-xs font-semibold transition select-none"
                >
                  {t("faculties.browse_docs", "تصفح مستندات الكلية")}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
