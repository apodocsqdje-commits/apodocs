"use client";

import { useState } from "react";
import { Trash2, Loader2 } from "lucide-react";
import { deleteDocument } from "@/actions/deleteAction";
import ModerationReasonModal from "./ModerationReasonModal";

interface DeleteButtonProps {
  documentId: string;
  documentUrl: string;
  documentTitle?: string;
  requireReason?: boolean;
  onSuccess?: () => void;
  variant?: "table" | "modal";
}

const DELETE_PRESETS = [
  "Contenu inapproprié / non académique",
  "Fichier non sérieux / spam",
  "Document vide ou corrompu",
  "Doublon confirmé",
];

export default function DeleteButton({
  documentId,
  documentUrl,
  documentTitle,
  requireReason = false,
  onSuccess,
  variant = "table",
}: DeleteButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleConfirmDelete = async (reason: string) => {
    setIsDeleting(true);
    try {
      const result = await deleteDocument(documentId, documentUrl, reason);
      if (!result.success) {
        alert(result.error || "Échec de la suppression du document.");
      } else {
        setIsModalOpen(false);
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      console.error("Delete action error:", err);
      alert("Une erreur inattendue est survenue lors de la suppression.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      {variant === "modal" ? (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          disabled={isDeleting}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer"
          title={documentTitle ? `Supprimer "${documentTitle}"` : "Supprimer définitivement"}
        >
          {isDeleting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
          ) : (
            <Trash2 className="w-4 h-4 text-white" />
          )}
          <span>Supprimer</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          disabled={isDeleting}
          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 active:bg-red-200/80 border border-red-200 rounded-lg transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer select-none"
          title={documentTitle ? `Supprimer "${documentTitle}"` : "Supprimer ce document"}
          aria-label="Supprimer le document"
        >
          {isDeleting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
          ) : (
            <Trash2 className="w-3.5 h-3.5 text-red-600" />
          )}
          <span>Supprimer</span>
        </button>
      )}

      <ModerationReasonModal
        isOpen={isModalOpen}
        mode="delete"
        title={`Supprimer "${documentTitle || "ce document"}"`}
        subtitle="Action définitive : le fichier sera supprimé de Cloudinary et de la base de données, avec journalisation du motif."
        confirmLabel="Supprimer définitivement"
        presetReasons={DELETE_PRESETS}
        required={requireReason}
        isLoading={isDeleting}
        onCancel={() => setIsModalOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
