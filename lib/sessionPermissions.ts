import { cache } from "react";
import { revalidatePath, revalidateTag } from "next/cache";
import type { UserRole } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  identifier: string | null;
  phone: string | null;
  role: UserRole;
  sessionId: string;
  facultyAcronym: string | null;
  departmentInfo: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  professorRulesAcceptedAt: Date | null;
  studentTermsAcceptedAt: Date | null;
}

/**
 * Per-request memoized authenticated user resolver backed by live PostgreSQL User + UserSession.
 */
export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.id },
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
    },
  });

  if (!user || !user.isActive) return null;

  return {
    ...user,
    sessionId: session.sessionId,
  };
});

export async function requireAdminUser(): Promise<AuthenticatedUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return null;
  return user;
}

export function revalidateDocumentCaches(documentId?: string): void {
  try {
    revalidateTag("documents", "default");
    if (documentId) {
      revalidateTag(`doc-${documentId}`, "default");
    }
    revalidatePath("/");
    revalidatePath("/documents");
    revalidatePath("/faculties");
    revalidatePath("/admin");
    revalidatePath("/my-submissions");
  } catch {
    // Ignore outside Next.js request context
  }
}
