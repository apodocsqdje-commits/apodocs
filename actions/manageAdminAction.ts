"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentAdminPermissions } from "@/lib/adminPermissions";

export type ManageAdminResult = {
  success: boolean;
  message?: string;
  error?: string;
};

export interface ModeratorPermissionsInput {
  allFaculties: boolean;
  allowedFaculties: string[];
  canApprove: boolean;
  canReject: boolean;
  canDelete: boolean;
  canFlag: boolean;
  canEnhance: boolean;
}

async function normalizeAndValidatePermissions(
  input: ModeratorPermissionsInput
): Promise<
  | { ok: true; data: ModeratorPermissionsInput }
  | { ok: false; error: string }
> {
  const hasAnyAction =
    input.canApprove ||
    input.canReject ||
    input.canDelete ||
    input.canFlag ||
    input.canEnhance;

  if (!hasAnyAction) {
    return {
      ok: false,
      error: "Veuillez sélectionner au moins une action autorisée pour ce modérateur.",
    };
  }

  if (input.allFaculties) {
    return {
      ok: true,
      data: {
        ...input,
        allFaculties: true,
        allowedFaculties: [],
      },
    };
  }

  const dbFaculties = await prisma.faculty.findMany({
    select: { acronym: true },
  });
  const validAcronyms = new Set(dbFaculties.map((f) => f.acronym.toUpperCase()));
  const normalizedFaculties = Array.from(
    new Set(
      (input.allowedFaculties || [])
        .map((f) => f.trim().toUpperCase())
        .filter((f) => validAcronyms.has(f))
    )
  );

  if (normalizedFaculties.length === 0) {
    return {
      ok: false,
      error: "Veuillez sélectionner au moins une faculté (ou choisir Toutes les facultés).",
    };
  }

  return {
    ok: true,
    data: {
      ...input,
      allFaculties: false,
      allowedFaculties: normalizedFaculties,
    },
  };
}

/**
 * Server Action: Creates a new MODERATOR account with granular faculty & action permissions.
 * Strictly protected for SUPER_ADMIN role only.
 */
export async function createModeratorAccount(
  prevState: ManageAdminResult | null,
  formData: FormData
): Promise<ManageAdminResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || perms.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Unauthorized: Seul un SUPER_ADMIN peut créer des comptes modérateurs.",
      };
    }

    const username = (formData.get("username") as string)?.trim();
    const password = (formData.get("password") as string)?.trim();

    if (!username || username.length < 3) {
      return {
        success: false,
        error: "Le nom d'utilisateur doit comporter au moins 3 caractères.",
      };
    }

    if (!password || password.length < 6) {
      return {
        success: false,
        error: "Le mot de passe doit comporter au moins 6 caractères.",
      };
    }

    const existing = await prisma.admin.findUnique({
      where: { username },
      select: { id: true },
    });

    if (existing) {
      return {
        success: false,
        error: `Le nom d'utilisateur "${username}" est déjà utilisé.`,
      };
    }

    const facultyScope = (formData.get("facultyScope") as string) || "ALL";
    const selectedFaculties = formData
      .getAll("allowedFaculties")
      .map((val) => String(val));

    const parsed = await normalizeAndValidatePermissions({
      allFaculties: facultyScope === "ALL",
      allowedFaculties: selectedFaculties,
      canApprove: formData.get("canApprove") === "on",
      canReject: formData.get("canReject") === "on",
      canDelete: formData.get("canDelete") === "on",
      canFlag: formData.get("canFlag") === "on",
      canEnhance: formData.get("canEnhance") === "on",
    });

    if (!parsed.ok) {
      return { success: false, error: parsed.error };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.admin.create({
      data: {
        username,
        password: hashedPassword,
        role: "MODERATOR",
        ...parsed.data,
      },
    });

    revalidatePath("/admin/manage-admins");
    revalidatePath("/admin");

    return {
      success: true,
      message: `Le compte modérateur "${username}" a été créé avec ses permissions personnalisées.`,
    };
  } catch (error) {
    console.error("Erreur createModeratorAccount:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de la création du compte modérateur.",
    };
  }
}

/**
 * Updates faculty scope and allowed actions for an existing MODERATOR account.
 */
export async function updateModeratorPermissions(
  adminId: string,
  input: ModeratorPermissionsInput
): Promise<ManageAdminResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || perms.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Unauthorized: Seul un SUPER_ADMIN peut modifier les permissions.",
      };
    }

    const target = await prisma.admin.findUnique({
      where: { id: adminId },
      select: { id: true, role: true, username: true },
    });

    if (!target || target.role !== "MODERATOR") {
      return {
        success: false,
        error: "Compte modérateur introuvable.",
      };
    }

    const parsed = await normalizeAndValidatePermissions(input);
    if (!parsed.ok) {
      return { success: false, error: parsed.error };
    }

    await prisma.admin.update({
      where: { id: adminId },
      data: parsed.data,
    });

    revalidatePath("/admin/manage-admins");
    revalidatePath("/admin");

    return {
      success: true,
      message: `Permissions mises à jour pour @${target.username}.`,
    };
  } catch (error) {
    console.error("Erreur updateModeratorPermissions:", error);
    return {
      success: false,
      error: "Impossible de mettre à jour les permissions du modérateur.",
    };
  }
}

/**
 * Server Action: Revokes access (deletes) a moderator account.
 * Strictly protected for SUPER_ADMIN role only.
 */
export async function revokeAdminAccess(
  adminId: string
): Promise<ManageAdminResult> {
  try {
    const perms = await getCurrentAdminPermissions();

    if (!perms || perms.role !== "SUPER_ADMIN") {
      return {
        success: false,
        error: "Unauthorized: Seul un SUPER_ADMIN a l'autorisation de révoquer un accès.",
      };
    }

    if (!adminId) {
      return {
        success: false,
        error: "Identifiant du compte requis.",
      };
    }

    if (perms.id === adminId) {
      return {
        success: false,
        error: "Action impossible: Vous ne pouvez pas révoquer votre propre compte administrateur.",
      };
    }

    const targetAdmin = await prisma.admin.findUnique({
      where: { id: adminId },
      select: { id: true, username: true, role: true },
    });

    if (!targetAdmin) {
      return {
        success: false,
        error: "Le compte administrateur spécifié n'existe pas.",
      };
    }

    await prisma.admin.delete({
      where: { id: adminId },
    });

    revalidatePath("/admin/manage-admins");

    return {
      success: true,
      message: `L'accès pour "${targetAdmin.username}" a été révoqué avec succès.`,
    };
  } catch (error) {
    console.error("Erreur revokeAdminAccess:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Erreur lors de la révocation de l'accès.",
    };
  }
}
