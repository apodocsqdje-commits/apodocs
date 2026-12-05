import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import AuthPortalClient from "@/components/AuthPortalClient";
import { getCurrentUser } from "@/lib/sessionPermissions";

export const metadata = {
  title: "إنشاء حساب طالب | ApoDocs v1.0",
  description: "تسجيل حساب طالب للمشاركة في رفع الملخصات الدراسية بكليات الناظور.",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;

  if (user) {
    redirect(user.role === "ADMIN" ? "/admin" : "/upload");
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <AuthPortalClient initialMode="register" nextPath={params.next} />
      </main>
    </div>
  );
}
