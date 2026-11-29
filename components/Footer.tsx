"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, Copy, Check, GraduationCap } from "lucide-react";
import Logo from "./Logo";
import { useI18n } from "@/lib/i18nContext";

const CONTACT_EMAIL = "contact@apodocs.qd.ge";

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
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-gray-100">
          {/* Left: Brand & Description */}
          <div className="max-w-md space-y-2">
            <Logo href="/" size="md" />
            <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
              {t(
                "footer.tagline",
                "Plateforme académique collaborative pour les étudiants des facultés de Nador (Université Mohammed Premier)."
              )}
            </p>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{t("footer.campus", "Campus de Nador • FSAN • FEGN • FSJPN • FLLAN")}</span>
            </p>
          </div>

          {/* Right: Quick Links + Contact Card */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm font-medium text-gray-600">
              <Link href="/documents" className="hover:text-blue-600 transition">
                {t("nav.documents", "Explorer")}
              </Link>
              <Link href="/faculties" className="hover:text-blue-600 transition">
                {t("nav.faculties", "Facultés")}
              </Link>
              <Link href="/upload" className="hover:text-blue-600 transition">
                {t("nav.upload", "Déposer")}
              </Link>
              <Link href="/about" className="hover:text-blue-600 transition">
                {t("nav.about", "À propos")}
              </Link>
            </nav>

            <div className="flex flex-col sm:items-end gap-2 bg-gray-50/80 border border-gray-200/90 rounded-2xl p-3.5 sm:p-4 w-full sm:w-auto">
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="font-semibold text-gray-900 select-all" dir="ltr">
                  {CONTACT_EMAIL}
                </span>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="p-1 rounded-md hover:bg-gray-200/70 text-gray-500 hover:text-gray-800 transition cursor-pointer"
                  title={t("footer.copy_email", "Copier l'e-mail")}
                  aria-label={t("footer.copy_email", "Copier l'e-mail")}
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Contact ApoDocs Nador")}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer select-none w-full sm:w-auto"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>{t("footer.contact_btn", "Nous contacter")}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] sm:text-xs text-gray-400">
          <span>
            © {new Date().getFullYear()} ApoDocs Nador.{" "}
            {t("footer.rights", "Projet étudiant ouvert et gratuit.")}
          </span>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="hover:text-blue-600 transition font-medium"
            dir="ltr"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  );
}
