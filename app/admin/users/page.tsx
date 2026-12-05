import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminUser } from "@/lib/sessionPermissions";
import AdminSidebarLayout from "@/components/AdminSidebarLayout";
import AdminUsersPanel, { type ManagedUserRow } from "@/components/AdminUsersPanel";

export const metadata = {
  title: "إدارة الأساتذة والطلبة | ApoDocs Admin",
  description:
    "إنشاء حسابات الأساتذة، عرض المسجلين، وإعادة تعيين كلمات المرور من لوحة الإدارة.",
};

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const admin = await requireAdminUser();
  if (!admin) {
    redirect("/admin/login");
  }

  const [users, pendingCount, totalDocuments] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        email: true,
        identifier: true,
        phone: true,
        role: true,
        facultyAcronym: true,
        departmentInfo: true,
        isActive: true,
        mustChangePassword: true,
        professorRulesAcceptedAt: true,
        studentTermsAcceptedAt: true,
        createdAt: true,
        _count: {
          select: { documents: true },
        },
      },
    }),
    prisma.document.count({ where: { status: "PENDING" } }),
    prisma.document.count(),
  ]);

  const serializedUsers: ManagedUserRow[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    identifier: u.identifier,
    phone: u.phone,
    role: u.role,
    facultyAcronym: u.facultyAcronym,
    departmentInfo: u.departmentInfo,
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    professorRulesAcceptedAt: u.professorRulesAcceptedAt?.toISOString() ?? null,
    studentTermsAcceptedAt: u.studentTermsAcceptedAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
    docsCount: u._count.documents,
  }));

  const usersCount = users.filter((u) => u.role !== "ADMIN").length;

  return (
    <AdminSidebarLayout
      user={{ name: admin.name, email: admin.email }}
      pendingCount={pendingCount}
      totalCount={totalDocuments}
      usersCount={usersCount}
      mustChangePassword={admin.mustChangePassword}
    >
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <AdminUsersPanel users={serializedUsers} currentAdminId={admin.id} />
      </div>
    </AdminSidebarLayout>
  );
}
