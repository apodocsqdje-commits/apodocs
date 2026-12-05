import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import {
  getDocumentAccessRecordRaw,
  getDocumentByIdRaw,
} from "@/lib/documentQueries";
import { logSecurityEvent } from "@/lib/securityAudit";
import { getCurrentUser } from "@/lib/sessionPermissions";
import { isValidEntityId } from "@/lib/validation";
import DocumentViewerShell from "@/components/DocumentViewerShell";

type PageParams = Promise<{
  id: string;
}>;

interface DocumentViewerPageProps {
  params: PageParams;
}

export const dynamic = "force-dynamic";

const getCachedApprovedDocumentById = (id: string) =>
  unstable_cache(
    async () => getDocumentByIdRaw(id),
    [`document-approved-${id}`],
    { revalidate: 60, tags: ["documents", `doc-${id}`] }
  )();

export default async function DocumentViewerPage({ params }: DocumentViewerPageProps) {
  const { id } = await params;

  if (!isValidEntityId(id)) {
    notFound();
  }

  const accessRecord = await getDocumentAccessRecordRaw(id);
  if (!accessRecord) {
    notFound();
  }

  let document = null;

  if (accessRecord.status === "APPROVED") {
    document = await getCachedApprovedDocumentById(id);
  } else {
    const user = await getCurrentUser();
    const isAuthorized =
      Boolean(user) &&
      (user!.role === "ADMIN" ||
        (Boolean(accessRecord.authorId) && user!.id === accessRecord.authorId));

    if (!isAuthorized) {
      await logSecurityEvent({
        eventType: "ACCESS_DENIED",
        severity: "WARN",
        actorId: user?.id || null,
        actorLabel: user?.email || "anonymous",
        targetId: accessRecord.id,
        details: `Unauthorized viewer access on ${accessRecord.status} document`,
      });
      notFound();
    }

    document = await getDocumentByIdRaw(id);
  }

  if (!document) {
    notFound();
  }

  const faculty = document.subject?.department?.faculty;
  const department = document.subject?.department;
  const subject = document.subject;

  const isPdf =
    /\.pdf($|\?)/i.test(document.fileUrl) || document.fileUrl.includes("/raw/upload/");
  const isImage =
    !isPdf &&
    (/\.(png|jpe?g|webp|gif)($|\?)/i.test(document.fileUrl) ||
      document.fileUrl.includes("/image/upload/"));

  const viewerUrl =
    accessRecord.status === "APPROVED"
      ? document.fileUrl
      : `/api/documents/${document.id}/download?inline=1`;
  const fallbackUrl = isPdf ? `/api/documents/${document.id}/download?inline=1` : undefined;
  const downloadUrl = `/api/documents/${document.id}/download`;

  return (
    <DocumentViewerShell
      document={{
        id: document.id,
        title: document.title,
        type: document.type,
        fileUrl: document.fileUrl,
        status: document.status,
        likes: document.likes || 0,
        views: document.views || 0,
        downloads: document.downloads || 0,
        authorName: document.authorName,
        authorRole: document.authorRole,
        createdAt: document.createdAt,
        facultyAcronym: faculty?.acronym,
        departmentName: department?.name,
        subjectName: subject?.name,
        semester: subject?.semester,
      }}
      viewerUrl={viewerUrl}
      fallbackUrl={fallbackUrl}
      downloadUrl={downloadUrl}
      isImage={isImage}
    />
  );
}
