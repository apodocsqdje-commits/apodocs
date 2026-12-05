import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AdminLoginForm from "@/components/AdminLoginForm";
import Navbar from "@/components/Navbar";
import { ShieldCheck, GraduationCap, LockKeyhole } from "lucide-react";

export const metadata = {
  title: "دخول الإدارة | ApoDocs v1.0",
  description: "بوابة الدخول المحمية الخاصة بمالك المنصة والإدارة.",
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getSession();

  if (session && session.role === "ADMIN") {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-3 shadow-xs">
              <GraduationCap className="w-4 h-4 text-blue-600" />
              <span>ApoDocs v1.0 • Université Mohammed Premier Nador</span>
            </div>

            <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/25 mb-4">
              <LockKeyhole className="w-6 h-6" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Espace Administration
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-gray-600">
              تسجيل الدخول مخصص لمدير المنصة (<span className="font-bold text-blue-700">ADMIN</span>).
            </p>
          </div>

          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-sm">
            <AdminLoginForm />
          </div>

          <div className="mt-6 text-center">
            <p className="text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-gray-400" />
              <span>حماية مشفرة عبر الجلسات الموثقة JWT HTTP-Only</span>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
