"use client";

import Link from "next/link";
import { APP_EDITION_LABEL, CONTACT_EMAIL, DEGREE_TRACKS, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/appConfig";
import { useI18n } from "@/lib/i18nContext";

export default function AboutView() {
  const { t } = useI18n();

  return (
    <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto w-full">
      {/* Hero Header (icon-free, typography-first) */}
      <div className="text-center max-w-3xl mx-auto mb-12">
        <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/95 border border-slate-200/90 text-slate-700 text-xs font-semibold mb-4 shadow-2xs">
          {APP_EDITION_LABEL}
        </span>

        <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
          {t("about.title", "حول منصة ApoDocs الناظور")}
        </h1>
        <p className="mt-2 text-lg sm:text-xl font-bold text-blue-700">
          {t("about.subtitle", "عن منصة ApoDocs لكليات التعليم العالي بالناظور")}
        </p>

        <p className="mt-4 text-sm sm:text-lg text-slate-600 leading-relaxed">
          {t(
            "about.lead",
            "ApoDocs هي المنصة الأكاديمية المخصصة لخدمة طلبة كليات الناظور (جامعة محمد الأول)، بهدف تيسير الوصول إلى المذكرات، والامتحانات السابقة، والمصادر التعليمية المعتمدة في بيئة آمنة ومنظمة ومجانية."
          )}
        </p>
      </div>

      {/* Bilingual Mission Statements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        {/* Arabic Mission Card */}
        <div
          className="bg-white/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-2xs flex flex-col justify-between text-start"
          dir="rtl"
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 mb-4 font-arabic">
              العربية • {t("about.mission_ar_title", "رسالتنا وأهدافنا")}
            </span>
            <h2 className="text-xl font-bold text-slate-900 mb-3 font-arabic">
              تيسير التحصيل العلمي والتعاون الطلابي بالناظور
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed font-arabic">
              {t(
                "about.mission_ar_desc",
                "تأسست منصة ApoDocs استجابةً لحاجة طلبة التعليم العالي بإقليم الناظور إلى فضاء أكاديمي منظم وموثوق لتبادل المحاضرات، وملخصات الدروس، ونماذج الامتحانات السابقة مع التصحيح."
              )}
            </p>
          </div>
          <div className="pt-4 mt-6 border-t border-slate-100 text-xs text-emerald-700 font-semibold font-arabic">
            {t("about.free_badge", "مبادرة غير ربحية مفتوحة لجميع الطلبة والباحثين")}
          </div>
        </div>

        {/* French Mission Card */}
        <div
          className="bg-white/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-2xs flex flex-col justify-between text-start"
          dir="ltr"
        >
          <div>
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 mb-4">
              Français • Notre Mission
            </span>
            <h2 className="text-xl font-bold text-slate-900 mb-3">
              Démocratiser l&apos;Accès au Savoir Universitaire
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              ApoDocs est née d&apos;une volonté commune d&apos;entraide étudiante à Nador. Notre objectif est de rassembler en un point d&apos;accès unique l&apos;ensemble des ressources pédagogiques des facultés de Nador (FEGN, FLLAN, FSAN, FSJPN).
            </p>
          </div>
          <div className="pt-4 mt-6 border-t border-slate-100 text-xs text-blue-700 font-semibold">
            100% Gratuit, Ouvert et Indépendant
          </div>
        </div>
      </div>

      {/* Core Pillars Grid (icon-free) */}
      <div className="mb-12">
        <div className="text-center mb-7">
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            {t("about.features_title", "الركائز الأساسية للمنصة")}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            مبادئ المنصة وضمانات الأمان والمصداقية الأكاديمية
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="bg-white/95 rounded-2xl p-6 border border-slate-200/90 shadow-2xs">
            <span className="inline-block text-[11px] font-bold text-blue-700 uppercase tracking-wider mb-2">
              01 • التحقق الأكاديمي
            </span>
            <h3 className="text-sm font-bold text-slate-900 mb-1.5">
              {t("about.feature_verified_title", "تدقيق وجودة أكاديمية 100%")}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t(
                "about.feature_verified_desc",
                "تخضع جميع ملخصات الطلبة للمراجعة اليدوية، فيما ينشر الأساتذة الموثّقون دعاماتهم بصيغة PDF مباشرة."
              )}
            </p>
          </div>

          <div className="bg-white/95 rounded-2xl p-6 border border-slate-200/90 shadow-2xs">
            <span className="inline-block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
              02 • الأمان والخصوصية
            </span>
            <h3 className="text-sm font-bold text-slate-900 mb-1.5">
              {t("about.feature_privacy_title", "حماية تامة للخصوصية والنزاهة")}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t(
                "about.feature_privacy_desc",
                "حماية كاملة لبيانات المستخدمين وجلسات العمل مع مراجعة دقيقة لضمان جودة المحتوى."
              )}
            </p>
          </div>

          <div className="bg-white/95 rounded-2xl p-6 border border-slate-200/90 shadow-2xs">
            <span className="inline-block text-[11px] font-bold text-emerald-700 uppercase tracking-wider mb-2">
              03 • الوصول المفتوح
            </span>
            <h3 className="text-sm font-bold text-slate-900 mb-1.5">
              {t("about.feature_free_title", "وصول مجاني ومفتوح للجميع")}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t(
                "about.feature_free_desc",
                "لا تتطلب المنصة أي اشتراك مدفوع لتصفح وتحميل الوثائق التعليمية المعتمدة."
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Academic Scope & Roadmap */}
      <div className="mb-12 bg-white/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-2xs" dir="rtl">
        <div className="mb-5 pb-4 border-b border-slate-100">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            النطاق الأكاديمي وخارطة التوسع ({APP_EDITION_LABEL})
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            إصدار الانطلاق مخصص لسلك الإجازة عبر الكليات الأربع (FEGN, FLLAN, FSAN, FSJPN) مع بنية جاهزة للتوسع.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEGREE_TRACKS.map((track) => (
            <div
              key={track.id}
              className={`rounded-2xl p-4 border ${
                track.active
                  ? "bg-blue-50/70 border-blue-200"
                  : "bg-slate-50/80 border-slate-200 opacity-90"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-slate-900">{track.labelAr}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    track.active
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {track.active ? "مفعّل حالياً" : "قريباً"}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{track.noteAr}</p>
              <p className="text-[11px] text-slate-400 mt-1.5" dir="ltr">
                {track.labelFr}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Call to Action */}
      <div className="bg-slate-900 rounded-3xl p-8 sm:p-10 text-white text-center shadow-md">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          شارك معرفتك مع طلبة الناظور
        </h2>
        <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
          كل محاضرة أو ملخص معتمد يساهم في دعم المسيرة الدراسية لمئات الطلبة عبر الكليات الأربع.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/upload"
            className="px-6 py-3 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs sm:text-sm transition select-none"
          >
            {t("upload.submit_btn", "رفع مستند")}
          </Link>
          <Link
            href="/documents"
            className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs sm:text-sm border border-slate-700 transition select-none"
          >
            {t("hero.browse_all", "تصفح كافة الوثائق")}
          </Link>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=Contact%20ApoDocs%20Nador`}
            className="px-6 py-3 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm border border-slate-700 transition select-none"
          >
            {CONTACT_EMAIL}
          </a>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm border border-slate-700 transition select-none"
            dir="ltr"
          >
            @{INSTAGRAM_HANDLE}
          </a>
        </div>
      </div>
    </main>
  );
}
