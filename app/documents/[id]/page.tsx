import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { getDocumentByIdRaw } from "@/lib/documentQueries";
import DocumentViewerShell from "@/components/DocumentViewerShell";

type PageParams = Promise<{
  id: string;
}>;

interface DocumentViewerPageProps {
  params: PageParams;
}

export const dynamic = "force-dynamic";

const getCachedDocumentById = (id: string) =>
  unstable_cache(
    async () => getDocumentByIdRaw(id),
    [`document-${id}`],
    { revalidate: 60, tags: ["documents", `doc-${id}`] }
  )();

export default async function DocumentViewerPage({ params }: DocumentViewerPageProps) {
  const { id } = await params;

  if (!id) {
    notFound();
  }

  const document = await getCachedDocumentById(id);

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
    (/\.(png|jpe?g|webp|gif|svg)($|\?)/i.test(document.fileUrl) ||
      document.fileUrl.includes("/image/upload/"));

  const viewerUrl = document.fileUrl;
  const fallbackUrl = isPdf ? `/api/documents/${document.id}/download?inline=1` : undefined;
  const downloadUrl = `/api/documents/${document.id}/download`;

  return (
    <DocumentViewerShell
      document={{
        id: document.id,
        title: document.title,
        type: document.type,
        fileUrl: document.fileUrl,
        likes: document.likes || 0,
        authorName: document.authorName,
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
