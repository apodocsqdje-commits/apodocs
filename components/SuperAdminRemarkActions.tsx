"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { dismissDocumentFlag } from "@/actions/flagAction";

export function DismissRemarkButton({
  documentId,
  onSuccess,
}: {
  documentId: string;
  onSuccess?: () => void;
}) {
  const [loading, setLoading] = useState(false);

  const handleDismiss = async () => {
    setLoading(true);
    try {
      const res = await dismissDocumentFlag(documentId);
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
      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition cursor-pointer disabled:opacity-50"
      title="Conserver le document et lever le signalement"
    >
      {loading ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Check className="w-3 h-3 text-emerald-600" />
      )}
      <span>Ignorer</span>
    </button>
  );
}
