"use client";

import { useState, useEffect, useRef, FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";
import LanguageSwitcher from "./LanguageSwitcher";
import { useI18n } from "@/lib/i18nContext";
import { useSessionUser } from "@/lib/sessionContext";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const sessionUser = useSessionUser();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [navQuery, setNavQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isMobileMenuOpen = openForPath === pathname;

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  const handleNavSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = navQuery.trim();
    setIsSearchOpen(false);
    setOpenForPath(null);
    if (trimmed) {
      router.push(`/documents?search=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/documents");
    }
  };

  const navLinks = [
    { href: "/", label: t("nav.home", "الرئيسية") },
    { href: "/faculties", label: t("nav.faculties", "الكليات الأربع") },
    { href: "/about", label: t("nav.about", "عن المنصة") },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand + Version Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/"
            className="group inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
          >
            <Logo />
          </Link>
          <span
            dir="ltr"
            className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80 tracking-tight"
          >
            v1.0 • Licence
          </span>
        </div>

        {/* Center Minimal Typography Navigation */}
        <nav className="hidden md:flex items-center justify-center gap-1.5">
          {navLinks.map(({ href, label }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-colors duration-150 ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Search Trigger, Language, Login/Session */}
        <div className="flex items-center justify-end gap-2">
          {/* Desktop Search Trigger / Expandable Quick Search */}
          {isSearchOpen ? (
            <form
              onSubmit={handleNavSearchSubmit}
              className="hidden sm:flex items-center gap-1 bg-white border border-slate-300 rounded-full px-2.5 py-1 shadow-2xs focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15"
            >
              <input
                ref={searchInputRef}
                type="text"
                value={navQuery}
                onChange={(e) => setNavQuery(e.target.value)}
                placeholder={t("hero.search_placeholder", "Ex: Algèbre, Droit, FEGN...")}
                className="w-40 lg:w-52 text-xs text-slate-900 placeholder-slate-400 bg-transparent outline-none px-1"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
              >
                {t("nav.search_trigger", "بحث")}
              </button>
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label={t("card.close", "إغلاق")}
                className="px-1.5 py-0.5 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ×
              </button>
            </form>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 transition cursor-pointer"
                aria-label={t("nav.search_trigger", "بحث")}
              >
                {t("nav.search_trigger", "بحث")}
              </button>
            </div>
          )}

          <LanguageSwitcher />

          {sessionUser ? (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                href="/upload"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition"
              >
                {t("nav.upload", "رفع مستند")}
              </Link>
              {sessionUser.role === "ADMIN" ? (
                <Link
                  href="/admin"
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-700 text-white hover:bg-blue-800 transition"
                >
                  {t("nav.admin", "لوحة الإدارة")}
                </Link>
              ) : (
                <Link
                  href="/my-submissions"
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition max-w-[160px] truncate"
                >
                  {sessionUser.name}
                </Link>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition whitespace-nowrap"
            >
              {t("nav.login_action", "تسجيل الدخول / Connexion")}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
            className="md:hidden inline-flex items-center justify-center p-2 rounded-xl text-slate-700 hover:bg-slate-100 border border-slate-200 cursor-pointer"
            aria-expanded={isMobileMenuOpen}
            aria-label={isMobileMenuOpen ? t("nav.close_menu", "Fermer") : t("nav.menu", "Menu")}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 top-16 z-40 md:hidden">
          <div
            className="fixed inset-0 top-16 bg-black/35 backdrop-blur-xs"
            onClick={() => setOpenForPath(null)}
          />
          <div
            className={`relative bg-white border-b border-slate-200 shadow-xl px-4 py-5 flex flex-col gap-2 max-h-[calc(100vh-4rem)] overflow-y-auto ${
              isRTL ? "text-right" : "text-left"
            }`}
          >
            <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
              <span dir="ltr" className="text-[11px] font-semibold text-slate-500">
                ApoDocs v1.0 • Licence
              </span>
              <Link
                href="/documents"
                onClick={() => setOpenForPath(null)}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {t("nav.documents", "استعراض الوثائق")}
              </Link>
            </div>

            {/* Mobile Search Form */}
            <form onSubmit={handleNavSearchSubmit} className="flex items-center gap-2 pt-1 pb-2">
              <input
                type="text"
                value={navQuery}
                onChange={(e) => setNavQuery(e.target.value)}
                placeholder={t("hero.search_placeholder", "Ex: Algèbre, Droit, FEGN...")}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-blue-600 focus:bg-white"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                {t("nav.search_trigger", "بحث")}
              </button>
            </form>

            {navLinks.map(({ href, label }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpenForPath(null)}
                  className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                    isActive
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </Link>
              );
            })}

            <Link
              href="/documents"
              onClick={() => setOpenForPath(null)}
              className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                pathname === "/documents"
                  ? "bg-slate-900 text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t("nav.documents", "استعراض الوثائق")}
            </Link>

            <div className="pt-3 mt-1 border-t border-slate-100 flex flex-col gap-2">
              {sessionUser ? (
                <>
                  <Link
                    href="/upload"
                    onClick={() => setOpenForPath(null)}
                    className="px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-900 text-center"
                  >
                    {t("nav.upload", "رفع مستند")}
                  </Link>
                  <Link
                    href={sessionUser.role === "ADMIN" ? "/admin" : "/my-submissions"}
                    onClick={() => setOpenForPath(null)}
                    className="px-3.5 py-2.5 rounded-xl text-sm font-bold bg-blue-700 text-white text-center"
                  >
                    {sessionUser.role === "ADMIN" ? t("nav.admin", "لوحة الإدارة") : sessionUser.name}
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpenForPath(null)}
                    className="px-3.5 py-2.5 rounded-xl text-sm font-bold bg-slate-900 text-white text-center"
                  >
                    {t("nav.login_action", "تسجيل الدخول / Connexion")}
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpenForPath(null)}
                    className="px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 text-slate-800 border border-slate-200 text-center"
                  >
                    إنشاء حساب طالب جديد
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
