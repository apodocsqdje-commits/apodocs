import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import MySubmissionsClient from "@/components/MySubmissionsClient";
import { listMyActiveSessions } from "@/actions/authAction";
import { getUserSubmissionsRaw } from "@/lib/documentQueries";
import { getCurrentUser } from "@/lib/sessionPermissions";

export const metadata = {
  title: "منشوراتي وحسابي | ApoDocs v1.0",
  description: "متابعة حالة المنشورات والملخصات وإدارة كلمة المرور والجلسات.",
};

export const dynamic = "force-dynamic";

export default async function MySubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/my-submissions");
  }

  const params = await searchParams;
  const [submissions, sessions] = await Promise.all([
    getUserSubmissionsRaw(user.id),
    listMyActiveSessions(),
  ]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <main className="flex-1">
        <MySubmissionsClient
          user={{
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            facultyAcronym: user.facultyAcronym,
            mustChangePassword: user.mustChangePassword,
          }}
          submissions={submissions}
          initialSessions={sessions}
          initialTab={params.tab}
        />
      </main>
    </div>
  );
}
