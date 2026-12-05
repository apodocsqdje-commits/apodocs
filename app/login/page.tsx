import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import AuthPortalClient from "@/components/AuthPortalClient";
import { getCurrentUser } from "@/lib/sessionPermissions";

export const metadata = {
  title: "تسجيل الدخول | ApoDocs v1.0",
  description: "بوابة الدخول للأساتذة والطلبة عبر البريد الإلكتروني أو المعرّف الأكاديمي.",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({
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
        <AuthPortalClient initialMode="login" nextPath={params.next} />
      </main>
    </div>
  );
}
