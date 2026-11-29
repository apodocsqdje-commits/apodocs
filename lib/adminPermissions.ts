import type { Prisma } from "@prisma/client";
import { revalidatePath, revalidateTag } from "next/cache";
import { getSession, type SessionRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AdminPermissions {
  id: string;
  username: string;
  role: SessionRole;
  allFaculties: boolean;
  allowedFaculties: string[];
  canApprove: boolean;
  canReject: boolean;
  canDelete: boolean;
  canFlag: boolean;
  canEnhance: boolean;
}

/**
 * Fetches live admin account & granular RBAC permissions from PostgreSQL.
 * Returns null if unauthenticated or if the account was revoked.
 */
export async function getCurrentAdminPermissions(): Promise<AdminPermissions | null> {
  const session = await getSession();
  if (!session) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      username: true,
      role: true,
      allFaculties: true,
      allowedFaculties: true,
      canApprove: true,
      canReject: true,
      canDelete: true,
      canFlag: true,
      canEnhance: true,
    },
  });

  if (!admin) return null;

  if (admin.role === "SUPER_ADMIN") {
    return {
      id: admin.id,
      username: admin.username,
      role: "SUPER_ADMIN",
      allFaculties: true,
      allowedFaculties: [],
      canApprove: true,
      canReject: true,
      canDelete: true,
      canFlag: true,
      canEnhance: true,
    };
  }

  return {
    id: admin.id,
    username: admin.username,
    role: "MODERATOR",
    allFaculties: Boolean(admin.allFaculties),
    allowedFaculties: (admin.allowedFaculties || [])
      .map((f) => f.trim().toUpperCase())
      .filter(Boolean),
    canApprove: Boolean(admin.canApprove),
    canReject: Boolean(admin.canReject),
    canDelete: Boolean(admin.canDelete),
    canFlag: Boolean(admin.canFlag),
    canEnhance: Boolean(admin.canEnhance),
  };
}

/**
 * Builds a Prisma Document where-filter restricting access to the admin's allowed faculties.
 */
export function buildFacultyScopeWhere(
  perms: AdminPermissions
): Prisma.DocumentWhereInput {
  if (perms.role === "SUPER_ADMIN" || perms.allFaculties) {
    return {};
  }

  if (perms.allowedFaculties.length === 0) {
    return { id: "__NO_FACULTY_ACCESS__" };
  }

  return {
    subject: {
      department: {
        faculty: {
          acronym: { in: perms.allowedFaculties },
        },
      },
    },
  };
}

/**
 * Checks if the admin is allowed to act on a document belonging to `facultyAcronym`.
 */
export function hasFacultyAccess(
  perms: AdminPermissions,
  facultyAcronym?: string | null
): boolean {
  if (perms.role === "SUPER_ADMIN" || perms.allFaculties) {
    return true;
  }
  if (!facultyAcronym) return false;
  return perms.allowedFaculties.includes(facultyAcronym.trim().toUpperCase());
}

/**
 * Loads target document and verifies whether `perms` allows access to its faculty.
 */
export async function verifyDocumentScope(
  perms: AdminPermissions,
  documentId: string
): Promise<
  | {
      ok: true;
      document: {
        id: string;
        title: string;
        fileUrl: string;
        authorName: string | null;
        facultyAcronym: string | null;
      };
    }
  | { ok: false; error: string }
> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      status: true,
      fileUrl: true,
      authorName: true,
      subject: {
        select: {
          department: {
            select: {
              faculty: {
                select: {
                  acronym: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!doc) {
    return { ok: false, error: "Document introuvable." };
  }

  if (perms.role === "MODERATOR" && doc.status !== "PENDING") {
    return {
      ok: false,
      error:
        "Accès restreint : Les modérateurs ne peuvent traiter que les documents en attente (Attendant).",
    };
  }

  const facultyAcronym = doc.subject?.department?.faculty?.acronym || null;
  if (!hasFacultyAccess(perms, facultyAcronym)) {
    return {
      ok: false,
      error:
        "Accès refusé : Ce document appartient à une faculté non assignée à votre compte.",
    };
  }

  return {
    ok: true,
    document: {
      id: doc.id,
      title: doc.title,
      fileUrl: doc.fileUrl,
      authorName: doc.authorName,
      facultyAcronym,
    },
  };
}

/**
 * Revalidates public and admin caches after a moderation mutation.
 */
export function revalidateDocumentCaches(documentId?: string): void {
  try {
    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/documents");
    revalidatePath("/faculties");
    revalidatePath("/my-uploads");
    if (documentId) {
      revalidatePath(`/documents/${documentId}`);
    }
    revalidateTag("documents", "default");
  } catch {
    // Ignore outside request context
  }
}
