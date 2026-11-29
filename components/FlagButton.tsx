"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { flagDocumentForDeletion } from "@/actions/flagAction";
import ModerationReasonModal from "./ModerationReasonModal";

interface FlagButtonProps {
  documentId: string;
  documentTitle?: string;
  alreadyFlagged?: boolean;
  onSuccess?: () => void;
  variant?: "table" | "modal";
}

const FLAG_PRESETS = [
  "Contenu non sérieux / à supprimer",
  "Contenu inapproprié ou hors sujet",
  "Document illisible / pages blanches",
  "Doublon inutile",
];

export default function FlagButton({
  documentId,
  documentTitle,
  alreadyFlagged = false,
  onSuccess,
  variant = "table",
}: FlagButtonProps) {
  const [isFlagging, setIsFlagging] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleConfirmFlag = async (reason: string) => {
    setIsFlagging(true);
    try {
      const result = await flagDocumentForDeletion(documentId, reason);
      if (!result.success) {
        alert(result.error || "Échec du signalement.");
      } else {
        setIsModalOpen(false);
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      console.error("Flag error:", err);
      alert("Une erreur est survenue lors du signalement.");
    } finally {
      setIsFlagging(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        disabled={isFlagging}
        className={`inline-flex items-center gap-1.5 font-semibold border transition-all disabled:opacity-50 cursor-pointer ${
          variant === "modal"
            ? "px-3.5 py-2 text-xs rounded-xl"
            : "px-2 py-1.5 text-xs rounded-lg shadow-xs"
        } ${
          alreadyFlagged
            ? "text-amber-800 bg-amber-100 border-amber-300 hover:bg-amber-200/80"
            : "text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-200"
        }`}
        title={
          alreadyFlagged
            ? "Modifier la remarque pour le Super Admin"
            : "Signaler au Super Admin pour suppression"
        }
      >
        {isFlagging ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
        ) : (
          <Flag className="w-3.5 h-3.5 text-amber-600" />
        )}
        <span>{alreadyFlagged ? "Signalé" : "Remarque"}</span>
      </button>

      <ModerationReasonModal
        isOpen={isModalOpen}
        mode="flag"
        title={`Signaler "${documentTitle || "ce document"}"`}
        subtitle="Votre remarque sera transmise au Super Admin qui décidera s'il faut supprimer définitivement ce fichier."
        confirmLabel="Envoyer au Super Admin"
        presetReasons={FLAG_PRESETS}
        required={true}
        isLoading={isFlagging}
        onCancel={() => setIsModalOpen(false)}
        onConfirm={handleConfirmFlag}
      />
    </>
  );
}
