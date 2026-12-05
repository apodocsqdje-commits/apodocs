import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import UploadStudioClient from "@/components/UploadStudioClient";
import { getCurrentUser } from "@/lib/sessionPermissions";

export const metadata = {
  title: "نشر ومشاركة الوثائق | ApoDocs v1.0",
  description:
    "مساحة الأساتذة للنشر المباشر لملفات PDF الأكاديمية، ومساحة الطلبة لإرسال الملخصات ومضغوطات الصور.",
};

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?next=/upload");
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <main className="flex-1">
        <UploadStudioClient
          user={{
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            facultyAcronym: user.facultyAcronym,
            mustChangePassword: user.mustChangePassword,
            professorRulesAccepted: Boolean(user.professorRulesAcceptedAt),
            studentTermsAccepted: Boolean(user.studentTermsAcceptedAt),
          }}
        />
      </main>
    </div>
  );
}
