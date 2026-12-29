"use client";

import Link from "next/link";
import HomeSearch from "./HomeSearch";
import { useI18n } from "@/lib/i18nContext";
import { APP_EDITION_LABEL, FACULTY_CARDS_META } from "@/lib/appConfig";

interface HeroProps {
  totalCount: number;
  facultyCounts?: Record<string, number>;
}

export default function Hero({ totalCount, facultyCounts = {} }: HeroProps) {
  const { t } = useI18n();

  return (
    <section className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto text-center">
        {/* Clean Academic Identity Pill */}
        <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-white/90 border border-slate-200/90 text-slate-700 text-xs font-semibold mb-6 shadow-2xs">
          <span>{APP_EDITION_LABEL}</span>
        </div>

        {/* Main Heading */}
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.18]">
          {t("hero.title_prefix", "مكتبتك الجامعية")}{" "}
          <span className="text-blue-700">{t("hero.title_highlight", "الرقمية المفتوحة")}</span>
        </h1>

        {/* Subtitle */}
        <p className="mt-4 sm:mt-5 text-sm sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
          {t(
            "hero.subtitle",
            "منصة أكاديمية هادئة ومنظمة لتبادل المحاضرات والامتحانات والملخصات المعتمدة لطلبة كليات الناظور الأربع."
          )}
        </p>

        {/* Centered Soft Search Bar */}
        <div className="mt-8 sm:mt-10">
          <HomeSearch />
        </div>

        {/* Calm Icon-Free Summary Stats */}
        <div className="mt-10 pt-8 border-t border-slate-200/80 max-w-3xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="px-4 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 shadow-2xs">
              <span className="block text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
                {totalCount > 0 ? `${totalCount}+` : "0"}
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {t("hero.stats_docs", "وثيقة معتمدة")}
              </span>
            </div>

            <div className="px-4 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 shadow-2xs">
              <span className="block text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
                4
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {t("hero.stats_faculties", "كليات بالناظور")}
              </span>
            </div>

            <div className="px-4 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 shadow-2xs">
              <span className="block text-xl sm:text-2xl font-extrabold text-slate-900">
                100%
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {t("hero.stats_verified", "تدقيق أكاديمي")}
              </span>
            </div>

            <div className="px-4 py-3.5 rounded-2xl bg-white/90 border border-slate-200/80 shadow-2xs">
              <span className="block text-xl sm:text-2xl font-extrabold text-blue-700">
                Licence
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {t("hero.stats_free", "سلك الإجازة")}
              </span>
            </div>
          </div>
        </div>

        {/* Clean Primary Actions */}
        <div className="mt-8 flex items-center justify-center flex-wrap gap-3">
          <Link
            href="/documents"
            className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs transition-all duration-150 active:scale-[0.98]"
          >
            {t("hero.browse_all", "تصفح كافة الوثائق")}
          </Link>

          <Link
            href="/upload"
            className="px-5 py-3 rounded-xl bg-white/95 hover:bg-slate-50 text-slate-800 font-semibold text-sm border border-slate-200/90 shadow-2xs transition-colors"
          >
            {t("hero.upload_cta", "نشر / رفع وثيقة")}
          </Link>

          <Link
            href="/faculties"
            className="px-5 py-3 rounded-xl bg-white/80 hover:bg-white text-slate-700 font-semibold text-sm border border-slate-200/80 transition-colors"
          >
            {t("hero.official_portals", "دليل الكليات الأربع")}
          </Link>
        </div>

        {/* Four Icon-Free Faculty Filter Cards (FEGN, FLLAN, FSAN, FSJPN) */}
        <div className="mt-14 text-start">
          <div className="flex items-end justify-between mb-5 flex-wrap gap-2">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
                {t("hero.browse_faculties_title", "الكليات الأربع بالناظور")}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t(
                  "hero.browse_faculties_desc",
                  "اختر الكلية لتصفية المحاضرات والامتحانات والملخصات الخاصة بها"
                )}
              </p>
            </div>

            <Link
              href="/faculties"
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline"
            >
              {t("hero.view_full_dir", "الدليل الكامل للكليات")}
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FACULTY_CARDS_META.map((fac) => {
              const count = facultyCounts[fac.id] ?? 0;
              return (
                <Link
                  key={fac.id}
                  href={`/documents?faculty=${fac.id}`}
                  className={`p-5 rounded-2xl bg-white/95 border border-slate-200/90 ${fac.borderHoverClass} hover:shadow-md transition-all duration-200 group flex flex-col justify-between min-h-[156px]`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        dir="ltr"
                        className={`px-2.5 py-0.5 rounded-md border font-bold text-xs tracking-wide ${fac.badgeClass}`}
                      >
                        {fac.acronym}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {count} {t("hero.documents_count", "وثيقة")}
                      </span>
                    </div>

                    <h3
                      dir="rtl"
                      className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug font-arabic"
                    >
                      {fac.nameAr}
                    </h3>
                    <p
                      dir="ltr"
                      className="text-[11px] font-medium text-slate-500 mt-1.5 leading-snug"
                    >
                      {fac.nameFr}
                    </p>
                  </div>

                  <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-600 group-hover:text-blue-700">
                    <span>{t("hero.browse_all", "تصفح الوثائق")}</span>
                    <span dir="ltr" className="text-[10px] uppercase tracking-wider text-slate-400 group-hover:text-blue-600">
                      {fac.acronym}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
