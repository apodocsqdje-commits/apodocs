"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { dismissDocumentFlag, resolveRemarkById } from "@/actions/flagAction";

export function DismissRemarkButton({
  documentId,
  remarkId,
  onSuccess,
}: {
  documentId?: string | null;
  remarkId?: string;
  onSuccess?: () => void;
}) {
  const [loading, setLoading] = useState(false);

  const handleDismiss = async () => {
    setLoading(true);
    try {
      const res = remarkId
        ? await resolveRemarkById(remarkId)
        : documentId
          ? await dismissDocumentFlag(documentId)
          : { success: false, error: "Identifiant manquant." };

      if (!res.success) {
        alert(res.error || "Erreur lors de l'archivage de la remarque.");
      } else if (onSuccess) {
        onSuccess();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDismiss}
      disabled={loading}
      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition cursor-pointer disabled:opacity-50"
      title="Marquer cette remarque comme traitée"
    >
      {loading ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Check className="w-3 h-3 text-emerald-600" />
      )}
      <span>Ignorer / Traité</span>
    </button>
  );
}
