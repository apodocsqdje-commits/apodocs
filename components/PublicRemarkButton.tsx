"use client";

import { useState } from "react";
import { MessageSquareWarning, CheckCircle2 } from "lucide-react";
import { submitPublicRemark } from "@/actions/flagAction";
import ModerationReasonModal from "./ModerationReasonModal";
import { useI18n } from "@/lib/i18nContext";

interface PublicRemarkButtonProps {
  documentId?: string | null;
  documentTitle?: string;
  searchContext?: string | null;
  variant?: "icon" | "button" | "text";
}

export default function PublicRemarkButton({
  documentId,
  documentTitle,
  searchContext,
  variant = "button",
}: PublicRemarkButtonProps) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);

  const isSearchLevel = !documentId;

  const presetReasons = isSearchLevel
    ? [
      t("remark.preset_not_found", "Document recherché introuvable"),
      t("remark.preset_wrong_section", "Les fichiers trouvés ne sont pas à leur place"),
      t("remark.preset_missing_exam", "Examens / TD manquants pour cette matière"),
      t("remark.preset_wrong_module_name", "Erreur dans le nom du module ou de la filière"),
    ]
    : [
      t("remark.preset_wrong_place", "Mal classé (mauvaise faculté, filière ou module)"),
      t("remark.preset_inappropriate", "Contenu inapproprié ou non sérieux"),
      t("remark.preset_unreadable", "Document illisible, flou ou incomplet"),
      t("remark.preset_duplicate", "Doublon ou fichier qui ne correspond pas au titre"),
    ];

  const handleConfirm = async (reason: string) => {
    setIsSubmitting(true);
    try {
      const res = await submitPublicRemark({
        documentId: documentId || null,
        reason,
        searchContext: searchContext || null,
      });
      if (!res.success) {
        alert(
          res.error ||
          t("remark.error_submit", "Impossible d'envoyer la remarque pour le moment.")
        );
      } else {
        setIsOpen(false);
        setSentNotice(true);
        window.setTimeout(() => setSentNotice(false), 3500);
      }
    } catch (err) {
      console.error("Public remark error:", err);
      alert(t("remark.error_submit", "Impossible d'envoyer la remarque pour le moment."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {sentNotice ? (
        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          {variant !== "text" && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
          <span>{t("remark.sent_short", "Remarque envoyée")}</span>
        </span>
      ) : variant === "text" ? (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(true);
          }}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-amber-800 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition cursor-pointer select-none"
          title={t("remark.button_tooltip", "Faire une remarque (mal classé ou inadapté)")}
        >
          {t("remark.button_label", "ملاحظة")}
        </button>
      ) : variant === "icon" ? (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(true);
          }}
          className="inline-flex items-center gap-1 p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition cursor-pointer active:scale-95 select-none"
          title={t("remark.button_tooltip", "Faire une remarque (mal classé ou inadapté)")}
          aria-label={t("remark.button_label", "Remarque")}
        >
          <MessageSquareWarning className="w-3.5 h-3.5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition cursor-pointer active:scale-95 select-none"
          title={t("remark.button_tooltip", "Faire une remarque (mal classé ou inadapté)")}
        >
          <MessageSquareWarning className="w-3.5 h-3.5 shrink-0 text-amber-600" />
          <span>
            {isSearchLevel
              ? t("remark.search_btn_label", "Remarque")
              : t("remark.button_label", "Remarque")}
          </span>
        </button>
      )}

      <ModerationReasonModal
        isOpen={isOpen}
        mode="flag"
        title={
          isSearchLevel
            ? t("remark.search_modal_title", "Signaler un manque ou problème de recherche")
            : `${t("remark.doc_modal_title", "Faire une remarque sur :")} "${documentTitle || ""}"`
        }
        subtitle={
          isSearchLevel
            ? t(
              "remark.search_modal_subtitle",
              "Vous n'avez pas trouvé ce que vous cherchez ou les documents ne sont pas à leur place ? Dites-le nous avec la raison."
            )
            : t(
              "remark.doc_modal_subtitle",
              "Ce document est mal classé, illisible ou ne correspond pas ? Expliquez la raison à l'administrateur."
            )
        }
        confirmLabel={t("remark.submit_btn", "Envoyer la remarque")}
        cancelLabel={t("card.close", "Fermer")}
        presetsHeading={t("remark.presets_heading", "Raisons fréquentes")}
        reasonFieldLabel={t("remark.reason_label", "Votre remarque et la raison *")}
        placeholder={t(
          "remark.placeholder",
          "Expliquez pourquoi ce document ou ce résultat n'est pas à sa place ou ce qu'il faut corriger..."
        )}
        errorMinLengthText={t(
          "remark.error_min_length",
          "Veuillez écrire votre remarque et la raison (minimum 3 caractères)."
        )}
        presetReasons={presetReasons}
        required={true}
        isLoading={isSubmitting}
        onCancel={() => setIsOpen(false)}
        onConfirm={handleConfirm}
      />
    </>
  );
}
