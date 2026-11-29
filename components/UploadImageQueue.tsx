"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  FileText,
  ImagePlus,
  Loader2,
  Minimize2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  CompressionPreset,
  PdfConversionProgress,
  PdfConversionResult,
} from "@/lib/imageToPdf";
import { useI18n } from "@/lib/i18nContext";

export interface ImageQueueItem {
  id: string;
  file: File;
  previewUrl: string;
}

interface UploadImageQueueProps {
  items: ImageQueueItem[];
  preset: CompressionPreset;
  onPresetChange: (preset: CompressionPreset) => void;
  compressedResult: PdfConversionResult | null;
  conversionProgress: PdfConversionProgress | null;
  isConverting: boolean;
  onAddMore: () => void;
  onRemoveItem: (id: string) => void;
  onMoveItem: (fromIndex: number, toIndex: number) => void;
  onReverseOrder: () => void;
  onClearAll: () => void;
  onCompressNow: () => void;
  formatFileSize: (bytes: number) => string;
}

export default function UploadImageQueue({
  items,
  preset,
  onPresetChange,
  compressedResult,
  conversionProgress,
  isConverting,
  onAddMore,
  onRemoveItem,
  onMoveItem,
  onReverseOrder,
  onClearAll,
  onCompressNow,
  formatFileSize,
}: UploadImageQueueProps) {
  const { t, isRTL } = useI18n();
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const totalRawBytes = items.reduce((acc, item) => acc + item.file.size, 0);
  const progressPct = conversionProgress
    ? Math.round((conversionProgress.current / Math.max(1, conversionProgress.total)) * 100)
    : 0;

  const presets: Array<{ value: CompressionPreset; label: string }> = [
    { value: "compact", label: t("upload.preset_compact", "Compression forte (taille min.)") },
    { value: "balanced", label: t("upload.preset_balanced", "Équilibré (recommandé)") },
    { value: "high", label: t("upload.preset_high", "Haute qualité") },
  ];

  return (
    <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/30 p-4 sm:p-5 space-y-4">
      {/* Header & Bulk Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gray-900">
            {items.length} {t("upload.images_selected", "image(s) sélectionnée(s) dans l'ordre")} •{" "}
            <span className="text-blue-700">{formatFileSize(totalRawBytes)}</span>
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            {t("upload.reorder_hint", "Glissez les images ou utilisez les flèches pour ordonner les pages avant conversion en PDF")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddMore}
            disabled={isConverting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{t("upload.add_more_images", "Ajouter d'autres images")}</span>
          </button>

          {items.length > 1 && (
            <button
              type="button"
              onClick={onReverseOrder}
              disabled={isConverting}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{t("upload.reverse_order", "Inverser l'ordre")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClearAll}
            disabled={isConverting}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t("upload.clear_all_images", "Tout supprimer")}</span>
          </button>
        </div>
      </div>

      {/* Ordered Thumbnails Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[380px] overflow-y-auto p-1">
        {items.map((item, idx) => (
          <div
            key={item.id}
            draggable={!isConverting}
            onDragStart={() => setDraggedIdx(idx)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (draggedIdx !== null && draggedIdx !== idx) {
                onMoveItem(draggedIdx, idx);
              }
              setDraggedIdx(null);
            }}
            onDragEnd={() => setDraggedIdx(null)}
            className={`group relative rounded-xl border bg-white p-2 shadow-2xs transition ${
              draggedIdx === idx ? "border-blue-500 opacity-60 scale-95" : "border-gray-200 hover:border-blue-400"
            }`}
          >
            {/* Page Order Badge */}
            <span className="absolute top-2.5 ltr:left-2.5 rtl:right-2.5 z-10 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-xs">
              #{idx + 1}
            </span>

            {/* Remove Button */}
            <button
              type="button"
              onClick={() => onRemoveItem(item.id)}
              disabled={isConverting}
              aria-label={t("upload.remove_file", "Supprimer")}
              className="absolute top-2.5 ltr:right-2.5 rtl:left-2.5 z-10 w-6 h-6 rounded-full bg-black/60 hover:bg-red-600 text-white flex items-center justify-center transition cursor-pointer disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-gray-100 border border-gray-100">
              <img
                src={item.previewUrl}
                alt={item.file.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="text-[10px] text-gray-500 truncate" title={item.file.name}>
                {formatFileSize(item.file.size)}
              </span>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0 || isConverting}
                  onClick={() => onMoveItem(idx, idx - 1)}
                  className="p-1 rounded bg-gray-100 hover:bg-blue-100 text-gray-700 hover:text-blue-700 disabled:opacity-30 cursor-pointer transition"
                  aria-label="Move earlier"
                >
                  {isRTL ? <ArrowRight className="w-3 h-3" /> : <ArrowLeft className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1 || isConverting}
                  onClick={() => onMoveItem(idx, idx + 1)}
                  className="p-1 rounded bg-gray-100 hover:bg-blue-100 text-gray-700 hover:text-blue-700 disabled:opacity-30 cursor-pointer transition"
                  aria-label="Move later"
                >
                  {isRTL ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Compress to PDF Controls */}
      <div className="rounded-xl bg-white border border-blue-200 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1">
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              {t("upload.compression_level", "Niveau de compression PDF")}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  disabled={isConverting}
                  onClick={() => onPresetChange(p.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                    preset === p.value
                      ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                      : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onCompressNow}
            disabled={isConverting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isConverting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Minimize2 className="w-4 h-4" />
            )}
            <span>{t("upload.compress_to_pdf", "Compress to PDF")}</span>
          </button>
        </div>

        {/* Live Conversion Progress */}
        {isConverting && conversionProgress && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-medium text-indigo-700">
              <span>
                {conversionProgress.phase === "assembling"
                  ? t("upload.assembling_pdf", "Assemblage du fichier PDF compressé...")
                  : t("upload.compressing_progress", "Compression {current}/{total}...")
                      .replace("{current}", String(conversionProgress.current))
                      .replace("{total}", String(conversionProgress.total))}
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-indigo-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Compressed PDF Preview Badge */}
        {!isConverting && compressedResult && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-semibold">
              <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {t("upload.pdf_ready", "PDF compressé prêt à être envoyé")} ({compressedResult.pageCount} p.)
              </span>
            </div>
            <div className="flex items-center gap-2 text-emerald-800">
              <span className="line-through text-gray-400">
                {formatFileSize(compressedResult.originalBytes)}
              </span>
              <span>→</span>
              <span className="font-bold text-emerald-700">
                {formatFileSize(compressedResult.compressedBytes)}
              </span>
              {compressedResult.savedPercent > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  <span>
                    {t("upload.saved_badge", "{percent}% économisés").replace(
                      "{percent}",
                      String(compressedResult.savedPercent)
                    )}
                  </span>
                </span>
              )}
            </div>
          </div>
        )}

        {!isConverting && !compressedResult && (
          <p className="text-[11px] text-gray-500">
            {t(
              "upload.auto_pdf_note",
              "Toutes les images seront automatiquement converties et compressées en un seul PDF lors de l'envoi."
            )}
          </p>
        )}
      </div>
    </div>
  );
}
