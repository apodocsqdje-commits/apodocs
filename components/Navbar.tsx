"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FolderSearch,
  Library,
  UploadCloud,
  Info,
  ShieldCheck,
  FileText,
  Menu,
  X,
  Home,
  LogIn,
  UserPlus,
  User,
} from "lucide-react";
import Logo from "./Logo";
import LanguageSwitcher from "./LanguageSwitcher";
import { useI18n } from "@/lib/i18nContext";
import { useSessionUser } from "@/lib/sessionContext";

export default function Navbar() {
  const pathname = usePathname();
  const { t, isRTL } = useI18n();
  const sessionUser = useSessionUser();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const isMobileMenuOpen = openForPath === pathname;

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMobileMenuOpen]);

  const navLinks = [
    { href: "/", label: t("nav.home", "Accueil"), icon: Home },
    { href: "/documents", label: t("nav.documents", "Explorer"), icon: FolderSearch },
    { href: "/faculties", label: t("nav.faculties", "Facultés"), icon: Library },
    { href: "/upload", label: t("nav.upload", "Publier / Déposer"), icon: UploadCloud },
    ...(sessionUser
      ? [{ href: "/my-submissions", label: t("nav.my_uploads", "Mon Espace"), icon: FileText }]
      : []),
    { href: "/about", label: t("nav.about", "À propos"), icon: Info },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center justify-start shrink-0">
          <Link
            href="/"
            className="group inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
          >
            <Logo />
          </Link>
        </div>

        <nav className="hidden md:flex items-center justify-center gap-1 sm:gap-1.5">
          {navLinks
            .filter((l) => l.href !== "/")
            .map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-blue-50 text-blue-600 shadow-2xs font-semibold"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${isActive ? "text-blue-600" : "text-gray-500"}`}
                  />
                  <span>{label}</span>
                </Link>
              );
            })}
        </nav>

        <div className="flex items-center justify-end gap-2">
          <LanguageSwitcher />

          {sessionUser ? (
            sessionUser.role === "ADMIN" ? (
              <Link
                href="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white shadow-2xs hover:bg-blue-700"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{t("nav.admin", "Admin")}</span>
              </Link>
            ) : (
              <Link
                href="/my-submissions"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 max-w-[160px]"
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{sessionUser.name}</span>
              </Link>
            )
          ) : (
            <div className="hidden sm:flex items-center gap-1.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-50 border border-gray-200 hover:bg-gray-100"
              >
                <LogIn className="w-3.5 h-3.5 text-blue-600" />
                <span>دخول</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>تسجيل طالب</span>
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
            className="md:hidden inline-flex items-center justify-center p-2 rounded-xl text-gray-700 hover:bg-gray-100 border border-gray-200 cursor-pointer"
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
            className="fixed inset-0 top-16 bg-black/40 backdrop-blur-xs"
            onClick={() => setOpenForPath(null)}
          />
          <div
            className={`relative bg-white border-b border-gray-200 shadow-xl px-4 py-5 flex flex-col gap-1 max-h-[calc(100vh-4rem)] overflow-y-auto ${
              isRTL ? "text-right" : "text-left"
            }`}
          >
            {navLinks.map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpenForPath(null)}
                  className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold ${
                    isActive
                      ? "bg-blue-50 text-blue-600 border border-blue-100"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? "text-blue-600" : "text-gray-400"}`} />
                  <span>{label}</span>
                </Link>
              );
            })}

            <div className="pt-3 mt-2 border-t border-gray-100 flex flex-col gap-2">
              {sessionUser ? (
                <Link
                  href={sessionUser.role === "ADMIN" ? "/admin" : "/my-submissions"}
                  onClick={() => setOpenForPath(null)}
                  className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold bg-blue-600 text-white"
                >
                  <ShieldCheck className="w-5 h-5" />
                  <span>
                    {sessionUser.role === "ADMIN" ? "لوحة الإدارة" : sessionUser.name}
                  </span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpenForPath(null)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold bg-gray-50 text-gray-800 border border-gray-200"
                  >
                    <LogIn className="w-5 h-5 text-blue-600" />
                    <span>تسجيل الدخول (أستاذ / طالب)</span>
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpenForPath(null)}
                    className="flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold bg-emerald-600 text-white"
                  >
                    <UserPlus className="w-5 h-5" />
                    <span>إنشاء حساب طالب جديد</span>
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
