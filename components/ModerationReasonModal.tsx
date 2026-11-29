"use client";

import { useState } from "react";
import { X, Loader2, AlertTriangle, XCircle, Trash2, Flag } from "lucide-react";

interface ModerationReasonModalProps {
  isOpen: boolean;
  mode: "reject" | "delete" | "flag";
  title: string;
  subtitle?: string;
  confirmLabel: string;
  cancelLabel?: string;
  presetsHeading?: string;
  reasonFieldLabel?: string;
  placeholder?: string;
  errorMinLengthText?: string;
  presetReasons: string[];
  required?: boolean;
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

function ModerationReasonModalContent({
  mode,
  title,
  subtitle,
  confirmLabel,
  cancelLabel = "Annuler",
  presetsHeading = "Motifs rapides",
  reasonFieldLabel,
  placeholder,
  errorMinLengthText = "Veuillez écrire un motif clair (minimum 3 caractères).",
  presetReasons,
  required = true,
  isLoading = false,
  onCancel,
  onConfirm,
}: Omit<ModerationReasonModalProps, "isOpen">) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isFlag = mode === "flag";
  const accentBg = isFlag
    ? "bg-amber-600 hover:bg-amber-700"
    : mode === "delete"
      ? "bg-red-600 hover:bg-red-700"
      : "bg-rose-600 hover:bg-rose-700";

  const iconBadge = isFlag
    ? "bg-amber-50 text-amber-600 border-amber-200"
    : "bg-rose-50 text-rose-600 border-rose-200";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (required && trimmed.length < 3) {
      setError(errorMinLengthText);
      return;
    }
    setError(null);
    await onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        e.stopPropagation();
        if (!isLoading) onCancel();
      }}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl border border-gray-200 shadow-2xl overflow-hidden text-start"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBadge}`}
            >
              {mode === "flag" ? (
                <Flag className="w-5 h-5" />
              ) : mode === "delete" ? (
                <Trash2 className="w-5 h-5" />
              ) : (
                <XCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-gray-900">{title}</h3>
              {subtitle && (
                <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
            aria-label={cancelLabel}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {presetReasons.length > 0 && (
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
                {presetsHeading}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {presetReasons.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReason(preset);
                      setError(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      reason === preset
                        ? "bg-blue-50 border-blue-300 text-blue-800"
                        : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              {reasonFieldLabel ||
                (required ? "Motif / Remarque (obligatoire) *" : "Motif (optionnel)")}
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                placeholder ||
                (isFlag
                  ? "Ex : Document non sérieux, mal classé, contenu inapproprié..."
                  : "Ex : Pages floues / illisibles, mauvaise filière, fichier en double...")
              }
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-gray-300 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition disabled:opacity-60 cursor-pointer ${accentBg}`}
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ModerationReasonModal(props: ModerationReasonModalProps) {
  if (!props.isOpen) return null;
  const { isOpen: _, ...rest } = props;
  void _;
  return <ModerationReasonModalContent {...rest} />;
}
