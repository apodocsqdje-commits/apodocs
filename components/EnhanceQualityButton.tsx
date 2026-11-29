"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Sparkles,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import {
  generateEnhancedDocument,
  type EnhancementMode,
  type EnhancedPreviewResult,
  type EnhanceProgress,
} from "@/lib/enhanceDocument";
import { replaceDocumentFile } from "@/actions/enhanceAction";

interface EnhanceQualityButtonProps {
  documentId: string;
  documentTitle: string;
  fileUrl: string;
  variant?: "table" | "modal";
  onSuccess?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export default function EnhanceQualityButton({
  documentId,
  documentTitle,
  fileUrl,
  variant = "table",
  onSuccess,
}: EnhanceQualityButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<EnhancementMode>("clarity");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [progress, setProgress] = useState<EnhanceProgress | null>(null);
  const [preview, setPreview] = useState<EnhancedPreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewRef = useRef<EnhancedPreviewResult | null>(null);

  const cleanupPreviewUrls = useCallback((target: EnhancedPreviewResult | null) => {
    if (!target) return;
    if (target.beforePreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(target.beforePreviewUrl);
    }
    if (target.afterPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(target.afterPreviewUrl);
    }
  }, []);

  const isPdf =
    /\.pdf($|\?)/i.test(fileUrl) || fileUrl.includes("/raw/upload/");

  const runEnhancement = useCallback(
    async (selectedMode: EnhancementMode) => {
      setIsProcessing(true);
      setError(null);
      cleanupPreviewUrls(previewRef.current);
      previewRef.current = null;
      setPreview(null);

      try {
        const result = await generateEnhancedDocument({
          documentId,
          title: documentTitle,
          isPdf,
          mode: selectedMode,
          onProgress: setProgress,
        });
        previewRef.current = result;
        setPreview(result);
      } catch (err) {
        console.error("Enhance preview error:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de traiter le fichier pour amélioration."
        );
      } finally {
        setIsProcessing(false);
        setProgress(null);
      }
    },
    [documentId, documentTitle, isPdf, cleanupPreviewUrls]
  );

  useEffect(() => {
    return () => {
      cleanupPreviewUrls(previewRef.current);
    };
  }, [cleanupPreviewUrls]);

  const handleOpen = () => {
    setIsOpen(true);
    void runEnhancement(mode);
  };

  const handleClose = () => {
    if (isSaving) return;
    setIsOpen(false);
    cleanupPreviewUrls(previewRef.current);
    previewRef.current = null;
    setPreview(null);
    setError(null);
  };

  const handleModeSwitch = (nextMode: EnhancementMode) => {
    setMode(nextMode);
    void runEnhancement(nextMode);
  };

  const handleSave = async () => {
    if (!preview) return;
    setIsSaving(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("documentId", documentId);
      formData.append("file", preview.file);
      const res = await replaceDocumentFile(formData);
      if (!res.success) {
        setError(res.error || "Erreur lors de la sauvegarde.");
      } else {
        handleClose();
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      console.error("Save enhanced document error:", err);
      setError("Une erreur inattendue est survenue lors de l'envoi.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`inline-flex items-center gap-1 font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition cursor-pointer ${
          variant === "modal"
            ? "px-3.5 py-2 text-xs rounded-xl"
            : "px-2 py-1.5 text-xs rounded-lg shadow-xs"
        }`}
        title="Améliorer la netteté et lisibilité sans alourdir le stockage"
      >
        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
        <span>{variant === "modal" ? "Améliorer qualité" : "Qualité"}</span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white w-full max-w-3xl rounded-2xl border border-gray-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] text-left">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-gray-900 truncate">
                    Améliorer la lisibilité : {documentTitle}
                  </h3>
                  <p className="text-xs text-gray-500">
                    Accentuation de netteté et contraste optimisée sans gonfler l&apos;espace Cloudinary.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                disabled={isSaving}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Mode selector */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isProcessing || isSaving}
                    onClick={() => handleModeSwitch("clarity")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                      mode === "clarity"
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Netteté &amp; Contraste (Équilibré)
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing || isSaving}
                    onClick={() => handleModeSwitch("scan")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                      mode === "scan"
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Scan Document Haute Lisibilité
                  </button>
                </div>

                {!isProcessing && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void runEnhancement(mode)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-100 border border-gray-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Recalculer</span>
                  </button>
                )}
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {isProcessing && (
                <div className="py-12 flex flex-col items-center justify-center gap-3 bg-gray-50 rounded-2xl border border-gray-200">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
                  <p className="text-xs font-semibold text-gray-700">
                    {progress
                      ? progress.phase === "loading"
                        ? "Chargement du fichier source..."
                        : progress.phase === "assembling"
                          ? "Finalisation du PDF optimisé..."
                          : `Amélioration en cours (${progress.current}/${progress.total})...`
                      : "Traitement en cours..."}
                  </p>
                </div>
              )}

              {!isProcessing && preview && (
                <>
                  {/* Size comparison banner */}
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-semibold text-indigo-950">
                      Aperçu comparatif ({preview.pageCount} page
                      {preview.pageCount > 1 ? "s" : ""})
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-gray-600">
                        Original : {formatBytes(preview.originalBytes)}
                      </span>
                      <span>→</span>
                      <span
                        className={`font-bold ${
                          preview.enhancedBytes <= preview.originalBytes * 1.15
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }`}
                      >
                        Optimisé : {formatBytes(preview.enhancedBytes)}
                      </span>
                    </div>
                  </div>

                  {/* Before / After visual comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-2 space-y-1.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 text-center">
                        Avant (Original)
                      </span>
                      <div className="aspect-[3/4] bg-white rounded-lg overflow-hidden border border-gray-200 flex items-center justify-center">
                        <img
                          src={preview.beforePreviewUrl}
                          alt="Aperçu original"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-2 space-y-1.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-indigo-700 text-center">
                        Après (Netteté améliorée)
                      </span>
                      <div className="aspect-[3/4] bg-white rounded-lg overflow-hidden border border-indigo-200 flex items-center justify-center">
                        <img
                          src={preview.afterPreviewUrl}
                          alt="Aperçu amélioré"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClose}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-200/70 transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isProcessing || isSaving || !preview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer shadow-xs"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Remplacement en cours...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Appliquer &amp; Remplacer le fichier</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
