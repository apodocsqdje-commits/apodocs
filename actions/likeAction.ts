"use server";

import { revalidateTag } from "next/cache";
import { pool } from "@/lib/dbPool";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getClientRequestMeta } from "@/lib/securityAudit";
import { isValidEntityId } from "@/lib/validation";

export type LikeActionResult = {
  success: boolean;
  likes: number;
  error?: string;
};

/**
 * Server Action: Rate-limited, race-safe atomic increment/decrement of APPROVED document likes
 * (ASVS 4.2.1, 11.1.3, 11.1.6).
 */
export async function toggleLikeDocument(
  documentId: string,
  decrement: boolean = false
): Promise<LikeActionResult> {
  try {
    if (!isValidEntityId(documentId)) {
      return { success: false, likes: 0, error: "Identifiant de document invalide." };
    }

    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "like-doc",
      identifier: `${meta.ipHash}:${documentId}`,
      maxRequests: 12,
      windowSeconds: 300,
      auditOnBlock: false,
    });
    if (!rl.allowed) {
      return {
        success: false,
        likes: 0,
        error: "Action temporairement limitée. Veuillez patienter.",
      };
    }

    const res = await pool.query<{ likes: number }>(
      `UPDATE "Document"
       SET "likes" = CASE WHEN $2 THEN GREATEST(0, "likes" - 1) ELSE "likes" + 1 END
       WHERE "id" = $1 AND "status" = 'APPROVED'
       RETURNING "likes"`,
      [documentId, Boolean(decrement)]
    );

    if (res.rows.length === 0) {
      return { success: false, likes: 0, error: "Document introuvable." };
    }

    try {
      revalidateTag("documents", "default");
    } catch {
      // Ignore outside request context
    }

    return {
      success: true,
      likes: Math.max(0, res.rows[0].likes),
    };
  } catch (error) {
    console.error("Erreur toggleLikeDocument:", error instanceof Error ? error.message : "unknown");
    return {
      success: false,
      likes: 0,
      error: "Impossible de mettre à jour les likes.",
    };
  }
}
