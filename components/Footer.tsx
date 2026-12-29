"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import { useI18n } from "@/lib/i18nContext";
import {
  APP_EDITION_LABEL,
  CONTACT_EMAIL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
} from "@/lib/appConfig";

export default function Footer() {
  const pathname = usePathname();
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  // Keep admin panels and full-screen document viewer chrome-free
  if (
    pathname?.startsWith("/admin") ||
    /^\/documents\/[^/]+$/.test(pathname || "")
  ) {
    return null;
  }

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <footer className="bg-white/90 backdrop-blur-xs border-t border-slate-200/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          {/* Brand & Campus Scope */}
          <div className="max-w-md space-y-2">
            <div className="flex items-center gap-2.5">
              <Logo href="/" size="md" />
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200"
              >
                v1.0 • Licence
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              {t(
                "footer.tagline",
                "منصة أكاديمية تشاركية لطلبة كليات الناظور (جامعة محمد الأول) لتسهيل الوصول إلى الدروس والامتحانات."
              )}
            </p>
            <p className="inline-block text-[11px] font-semibold text-slate-700 bg-slate-100/80 border border-slate-200/80 px-2.5 py-1 rounded-full">
              {t("footer.campus", "القطب الجامعي الناظور • FEGN • FLLAN • FSAN • FSJPN")}
            </p>
          </div>

          {/* Navigation & Contact */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-medium text-slate-600">
              <Link href="/" className="hover:text-blue-700 transition">
                {t("nav.home", "الرئيسية")}
              </Link>
              <Link href="/documents" className="hover:text-blue-700 transition">
                {t("nav.documents", "استعراض الوثائق")}
              </Link>
              <Link href="/faculties" className="hover:text-blue-700 transition">
                {t("nav.faculties", "الكليات الأربع")}
              </Link>
              <Link href="/about" className="hover:text-blue-700 transition">
                {t("nav.about", "عن المنصة")}
              </Link>
            </nav>

            <div className="flex flex-col sm:items-end gap-2.5 bg-slate-50/90 border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 w-full sm:w-auto">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-900 select-all" dir="ltr">
                  {CONTACT_EMAIL}
                </span>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold transition cursor-pointer"
                >
                  {copied ? "تم النسخ" : t("footer.copy_email", "نسخ")}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Contact ApoDocs Nador")}`}
                  className="flex-1 sm:flex-initial text-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition cursor-pointer select-none"
                >
                  {t("footer.contact_btn", "تواصل معنا")}
                </a>

                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-initial text-center px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs sm:text-sm font-semibold transition cursor-pointer select-none"
                  dir="ltr"
                >
                  @{INSTAGRAM_HANDLE}
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400">
          <span>
            © {new Date().getFullYear()} {APP_EDITION_LABEL} •{" "}
            {t("footer.rights", "مبادرة طلابية مفتوحة ومجانية.")}
          </span>
          <div className="flex items-center gap-4" dir="ltr">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-700 transition font-medium"
            >
              @{INSTAGRAM_HANDLE}
            </a>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="hover:text-blue-700 transition font-medium"
            >
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
