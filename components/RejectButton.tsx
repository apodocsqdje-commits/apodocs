"use client";

import { useState } from "react";
import { XCircle, Loader2 } from "lucide-react";
import { rejectDocument } from "@/actions/rejectAction";
import ModerationReasonModal from "./ModerationReasonModal";

interface RejectButtonProps {
  documentId: string;
  documentTitle?: string;
  onSuccess?: () => void;
  variant?: "table" | "modal";
}

const REJECT_PRESETS = [
  "Qualité illisible ou pages floues",
  "Mauvaise faculté / module incorrect",
  "Document en double déjà publié",
  "Contenu incomplet ou hors programme",
  "Contenu inapproprié / non sérieux",
];

export default function RejectButton({
  documentId,
  documentTitle,
  onSuccess,
  variant = "table",
}: RejectButtonProps) {
  const [isRejecting, setIsRejecting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleConfirmReject = async (reason: string) => {
    setIsRejecting(true);
    try {
      const result = await rejectDocument(documentId, reason);
      if (!result.success) {
        alert(result.error || "Échec du rejet du document.");
      } else {
        setIsModalOpen(false);
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      console.error("Reject action error:", err);
      alert("Une erreur inattendue est survenue lors du rejet.");
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <>
      {variant === "modal" ? (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          disabled={isRejecting}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 border border-rose-200 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
          title="Rejeter ce document avec un motif"
        >
          {isRejecting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
              <span>Rejet en cours...</span>
            </>
          ) : (
            <>
              <XCircle className="w-4 h-4 text-rose-600" />
              <span>Rejeter</span>
            </>
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          disabled={isRejecting}
          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 border border-rose-200 rounded-lg transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer"
          title={documentTitle ? `Rejeter "${documentTitle}"` : "Rejeter ce document"}
          aria-label="Rejeter le document"
        >
          {isRejecting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-600" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
          )}
          <span>Rejeter</span>
        </button>
      )}

      <ModerationReasonModal
        isOpen={isModalOpen}
        mode="reject"
        title={`Rejeter "${documentTitle || "ce document"}"`}
        subtitle="Le motif saisi sera affiché à l'étudiant et visible par l'équipe de modération."
        confirmLabel="Confirmer le rejet"
        presetReasons={REJECT_PRESETS}
        required={true}
        isLoading={isRejecting}
        onCancel={() => setIsModalOpen(false)}
        onConfirm={handleConfirmReject}
      />
    </>
  );
}
