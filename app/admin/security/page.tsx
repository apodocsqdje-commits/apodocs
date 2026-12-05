import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { listMyActiveSessions } from "@/actions/authAction";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/sessionPermissions";
import AdminSidebarLayout from "@/components/AdminSidebarLayout";
import AccountSecurityPanel from "@/components/AccountSecurityPanel";

export const metadata = {
  title: "أمان الحساب | ApoDocs Admin",
  description: "تغيير كلمة المرور وإدارة الجلسات النشطة لحساب المدير.",
};

export const dynamic = "force-dynamic";

export default async function AdminSecurityPage() {
  const admin = await requireAdminUser();
  if (!admin) {
    redirect("/admin/login");
  }

  const [sessions, pendingCount, totalCount, usersCount] = await Promise.all([
    listMyActiveSessions(),
    prisma.document.count({ where: { status: "PENDING" } }),
    prisma.document.count(),
    prisma.user.count({ where: { role: { in: ["PROFESSOR", "STUDENT"] } } }),
  ]);

  return (
    <AdminSidebarLayout
      user={{ name: admin.name, email: admin.email }}
      pendingCount={pendingCount}
      totalCount={totalCount}
      usersCount={usersCount}
      mustChangePassword={admin.mustChangePassword}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6" dir="ltr">
        <div className="pb-4 border-b border-gray-200/80">
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Tableau de Bord</span>
            </Link>
            <span className="text-xs text-gray-400">•</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>DGSSI / OWASP ASVS</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Sécurité du Compte Admin
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-gray-600">
            Modifiez votre mot de passe et contrôlez vos sessions actives.
          </p>
        </div>

        <AccountSecurityPanel
          username={admin.email}
          mustChangePassword={admin.mustChangePassword}
          initialSessions={sessions}
        />
      </div>
    </AdminSidebarLayout>
  );
}
