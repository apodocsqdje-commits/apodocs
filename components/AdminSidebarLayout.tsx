"use client";

import { useState, ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "./LogoutButton";
import {
  LayoutDashboard,
  Users,
  UploadCloud,
  Globe,
  Menu,
  X,
  ShieldCheck,
  KeyRound,
  GraduationCap,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

interface AdminSidebarLayoutProps {
  children: ReactNode;
  user: {
    name: string;
    email: string;
  };
  pendingCount: number;
  totalCount: number;
  usersCount?: number;
  mustChangePassword?: boolean;
}

export default function AdminSidebarLayout({
  children,
  user,
  pendingCount,
  totalCount,
  usersCount = 0,
  mustChangePassword = false,
}: AdminSidebarLayoutProps) {
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const navItems = [
    {
      label: "لوحة التحكم والمراجعة",
      href: "/admin",
      icon: LayoutDashboard,
      active: pathname === "/admin",
      badge: pendingCount > 0 ? `${pendingCount} قيد المراجعة` : null,
      badgeColor: "bg-amber-100 text-amber-800",
    },
    {
      label: "الأساتذة والطلبة وكلمات المرور",
      href: "/admin/users",
      icon: Users,
      active: pathname === "/admin/users",
      badge: usersCount > 0 ? `${usersCount}` : null,
      badgeColor: "bg-blue-100 text-blue-700",
    },
    {
      label: "نشر وثيقة PDF مباشرة",
      href: "/upload",
      icon: UploadCloud,
      active: pathname === "/upload",
      badge: null,
      badgeColor: "",
    },
    {
      label: "الأمان وكلمة المرور",
      href: "/admin/security",
      icon: KeyRound,
      active: pathname === "/admin/security",
      badge: mustChangePassword ? "تحديث مطلوب" : null,
      badgeColor: "bg-red-100 text-red-700",
    },
  ];

  const renderSidebarBody = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-gray-100 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight text-gray-900">
              ApoDocs <span className="text-blue-600">v1.0</span>
            </span>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Admin Console
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setIsMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-gray-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role Card */}
      <div className="m-3 p-3.5 rounded-2xl border bg-blue-50/60 border-blue-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-gray-900 truncate">{user.name}</p>
            <p className="text-[11px] font-semibold text-blue-700 truncate" dir="ltr">
              {user.email}
            </p>
          </div>
        </div>
        <div className="mt-2.5 pt-2 border-t border-blue-200/50 flex items-center justify-between text-[11px] font-bold text-gray-600">
          <span>المجموع: {totalCount} وثيقة</span>
          <span className="text-amber-700">قيد الانتظار: {pendingCount}</span>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 px-3 py-2 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setIsMobileOpen(false)}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                item.active
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge ? (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                    item.active ? "bg-white/20 text-white" : item.badgeColor
                  }`}
                >
                  {item.badge}
                </span>
              ) : (
                <ChevronRight className="w-3.5 h-3.5 opacity-40 shrink-0" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Links */}
      <div className="p-3 border-t border-gray-100 space-y-2">
        <Link
          href="/documents"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition"
        >
          <span className="inline-flex items-center gap-2">
            <Globe className="w-4 h-4 text-gray-400" />
            <span>تصفح الفهرس العام</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 opacity-50" />
        </Link>
        <LogoutButton />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50/80 flex flex-col lg:flex-row font-sans text-gray-900" dir="rtl">
      {/* Mobile Header */}
      <header className="lg:hidden bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-base font-extrabold text-gray-900">
            ApoDocs <span className="text-blue-600">Admin</span>
          </span>
        </div>
        {pendingCount > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold">
            {pendingCount} معلق
          </span>
        )}
      </header>

      {/* Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl z-10">
            {renderSidebarBody()}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 bg-white border-l border-gray-200 sticky top-0 h-screen">
        {renderSidebarBody()}
      </aside>

      {/* Content */}
      <main className="flex-1 min-w-0 flex flex-col">{children}</main>
    </div>
  );
}
