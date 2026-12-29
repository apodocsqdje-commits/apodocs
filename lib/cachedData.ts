import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { NADOR_FACULTIES } from "@/lib/nadorData";

/**
 * Slim `select` for public document cards — excludes internal metadata.
 */
export const documentCardSelect = {
  id: true,
  title: true,
  type: true,
  fileUrl: true,
  fileSizeBytes: true,
  status: true,
  authorName: true,
  likes: true,
  views: true,
  downloads: true,
  createdAt: true,
  author: {
    select: {
      name: true,
      role: true,
    },
  },
  subject: {
    select: {
      name: true,
      semester: true,
      department: {
        select: {
          name: true,
          faculty: {
            select: {
              name: true,
              acronym: true,
            },
          },
        },
      },
    },
  },
} as const;

export const getCachedApprovedCount = unstable_cache(
  async (): Promise<number> => {
    try {
      return await prisma.document.count({
        where: { status: "APPROVED", degreeLevel: "LICENCE" },
      });
    } catch (error) {
      console.error("Error fetching cached approved count:", error);
      return 0;
    }
  },
  ["approved-documents-count"],
  {
    revalidate: 60,
    tags: ["documents", "documents-count"],
  }
);

export const getCachedFeaturedDocuments = unstable_cache(
  async (limit: number = 6) => {
    try {
      const rows = await prisma.document.findMany({
        where: { status: "APPROVED", degreeLevel: "LICENCE" },
        orderBy: [{ likes: "desc" }, { downloads: "desc" }, { createdAt: "desc" }],
        take: limit,
        select: documentCardSelect,
      });

      return rows.map((row) => ({
        id: row.id,
        title: row.title,
        type: row.type,
        fileUrl: row.fileUrl,
        fileSizeBytes: row.fileSizeBytes,
        status: row.status,
        authorName: row.author?.name ?? row.authorName,
        authorRole: row.author?.role,
        likes: row.likes,
        views: row.views,
        downloads: row.downloads,
        createdAt: row.createdAt,
        subject: row.subject,
      }));
    } catch (error) {
      console.error("Error fetching cached featured documents:", error);
      return [];
    }
  },
  ["featured-documents"],
  {
    revalidate: 60,
    tags: ["documents", "featured-documents"],
  }
);

export const getCachedFacultyCounts = unstable_cache(
  async (): Promise<Record<string, number>> => {
    try {
      const grouped = await prisma.document.groupBy({
        by: ["faculty"],
        where: {
          status: "APPROVED",
          degreeLevel: "LICENCE",
          faculty: { not: null },
        },
        _count: { _all: true },
      });

      const map: Record<string, number> = {};
      for (const f of NADOR_FACULTIES) {
        map[f.id] = 0;
      }
      for (const item of grouped) {
        if (item.faculty) {
          map[item.faculty] = item._count._all;
        }
      }
      return map;
    } catch (error) {
      console.error("Error fetching cached faculty counts:", error);
      return {};
    }
  },
  ["faculty-document-counts"],
  {
    revalidate: 120,
    tags: ["documents", "faculty-counts"],
  }
);
