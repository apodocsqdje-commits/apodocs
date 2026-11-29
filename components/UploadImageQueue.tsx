"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  GripVertical,
  ImagePlus,
  ListOrdered,
  Loader2,
  Maximize2,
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

  // Touch + Mouse Pointer Drag State
  const [pointerDragIdx, setPointerDragIdx] = useState<number | null>(null);
  const [hoverDropIdx, setHoverDropIdx] = useState<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // Tap-to-Number sequential mode
  const [tapOrderMode, setTapOrderMode] = useState(false);
  const [nextTapSlot, setNextTapSlot] = useState(1);

  // Interactive Lightbox Flipper state
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [lightboxTargetSlot, setLightboxTargetSlot] = useState(1);
  const swipeStartXRef = useRef<number | null>(null);

  const safeLightboxIdx =
    lightboxIdx === null || items.length === 0
      ? null
      : Math.min(lightboxIdx, items.length - 1);
  const safeNextTapSlot = Math.min(nextTapSlot, Math.max(1, items.length));
  const safeLightboxTargetSlot = Math.min(
    lightboxTargetSlot,
    Math.max(1, items.length)
  );

  // Global Pointer listeners for touch + desktop drag-and-drop
  useEffect(() => {
    if (pointerDragIdx === null) return;

    const findQueueIndexAtPoint = (clientX: number, clientY: number): number | null => {
      const elements = document.elementsFromPoint(clientX, clientY);
      for (const el of elements) {
        const card = (el as HTMLElement).closest?.("[data-queue-idx]") as HTMLElement | null;
        if (card) {
          const parsed = Number(card.dataset.queueIdx);
          if (!Number.isNaN(parsed)) return parsed;
        }
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!pointerStartRef.current.active) return;
      const targetIdx = findQueueIndexAtPoint(e.clientX, e.clientY);
      if (targetIdx !== null) {
        setHoverDropIdx(targetIdx);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dropIdx =
        findQueueIndexAtPoint(e.clientX, e.clientY) ?? hoverDropIdx ?? pointerDragIdx;
      if (dropIdx !== null && dropIdx !== pointerDragIdx) {
        onMoveItem(pointerDragIdx, dropIdx);
      }
      pointerStartRef.current.active = false;
      setPointerDragIdx(null);
      setHoverDropIdx(null);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [pointerDragIdx, hoverDropIdx, onMoveItem]);

  // Keyboard navigation inside Lightbox Flipper
  useEffect(() => {
    if (safeLightboxIdx === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIdx(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((idx) =>
          idx === null ? null : Math.min(items.length - 1, idx + 1)
        );
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((idx) => (idx === null ? null : Math.max(0, idx - 1)));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [safeLightboxIdx, items.length]);

  const handleDragHandlePointerDown = (idx: number, e: React.PointerEvent) => {
    if (isConverting) return;
    e.preventDefault();
    e.stopPropagation();
    pointerStartRef.current = { x: e.clientX, y: e.clientY, active: true };
    setPointerDragIdx(idx);
    setHoverDropIdx(idx);
  };

  const handleCardClick = (idx: number) => {
    if (isConverting) return;
    if (tapOrderMode) {
      const targetIndex = Math.min(items.length - 1, Math.max(0, safeNextTapSlot - 1));
      if (idx !== targetIndex) {
        onMoveItem(idx, targetIndex);
      }
      setNextTapSlot(safeNextTapSlot >= items.length ? 1 : safeNextTapSlot + 1);
      return;
    }
    setLightboxTargetSlot(1);
    setLightboxIdx(idx);
  };

  const handleAssignSlotInLightbox = (targetSlot: number) => {
    if (safeLightboxIdx === null) return;
    const boundedSlot = Math.min(items.length, Math.max(1, targetSlot));
    const targetIdx = boundedSlot - 1;
    if (safeLightboxIdx !== targetIdx) {
      onMoveItem(safeLightboxIdx, targetIdx);
    }
    const nextSlot = boundedSlot >= items.length ? 1 : boundedSlot + 1;
    setLightboxTargetSlot(nextSlot);
    const nextViewIdx = Math.min(items.length - 1, boundedSlot);
    setLightboxIdx(nextViewIdx);
  };

  const totalRawBytes = items.reduce((acc, item) => acc + item.file.size, 0);
  const progressPct = conversionProgress
    ? Math.round((conversionProgress.current / Math.max(1, conversionProgress.total)) * 100)
    : 0;

  const presets: Array<{ value: CompressionPreset; label: string }> = [
    { value: "compact", label: t("upload.preset_compact", "Compression forte (taille min.)") },
    { value: "balanced", label: t("upload.preset_balanced", "Équilibré (recommandé)") },
    { value: "high", label: t("upload.preset_high", "Haute qualité") },
  ];

  const activeLightboxItem =
    safeLightboxIdx !== null && items[safeLightboxIdx] ? items[safeLightboxIdx] : null;

  return (
    <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/30 p-3.5 sm:p-5 space-y-4">
      {/* Header & Bulk Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gray-900">
            {items.length}{" "}
            {t("upload.images_selected", "image(s) sélectionnée(s) dans l'ordre")} •{" "}
            <span className="text-blue-700">{formatFileSize(totalRawBytes)}</span>
          </p>
          <p className="text-xs text-gray-500 mt-0.5">
            {t(
              "upload.reorder_hint",
              "Glissez via la poignée, cliquez une image pour feuilleter et numéroter, ou utilisez les flèches."
            )}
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
            <>
              <button
                type="button"
                onClick={() => {
                  setLightboxTargetSlot(1);
                  setLightboxIdx(0);
                }}
                disabled={isConverting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50 shadow-2xs"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{t("upload.flip_order_btn", "Feuilleter & Numéroter")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTapOrderMode((v) => !v);
                  setNextTapSlot(1);
                }}
                disabled={isConverting}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                  tapOrderMode
                    ? "bg-amber-500 border-amber-500 text-white shadow-xs"
                    : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>
                  {tapOrderMode
                    ? `${t("upload.tap_next_slot", "Prochaine :")} #${safeNextTapSlot}`
                    : t("upload.tap_order_mode", "Numérotation rapide")}
                </span>
              </button>

              <button
                type="button"
                onClick={onReverseOrder}
                disabled={isConverting}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-medium transition cursor-pointer disabled:opacity-50"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{t("upload.reverse_order", "Inverser l'ordre")}</span>
              </button>
            </>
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

      {tapOrderMode && items.length > 1 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-2 flex-wrap">
          <span>
            {t(
              "upload.tap_order_instruction",
              "Touchez les images dans l'ordre souhaité : votre prochain clic placera l'image en position"
            )}{" "}
            <strong className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-950">
              #{safeNextTapSlot}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setNextTapSlot(1)}
            className="text-xs font-bold text-amber-800 underline cursor-pointer"
          >
            {t("upload.reset_to_one", "Recommencer à #1")}
          </button>
        </div>
      )}

      {/* Ordered Thumbnails Grid with Pointer/Touch Drag-and-Drop */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[420px] overflow-y-auto p-1 select-none">
        {items.map((item, idx) => {
          const isBeingDragged = pointerDragIdx === idx;
          const isDropTarget =
            hoverDropIdx === idx && pointerDragIdx !== null && pointerDragIdx !== idx;

          return (
            <div
              key={item.id}
              data-queue-idx={idx}
              className={`group relative rounded-xl border bg-white p-2 shadow-2xs transition ${
                isBeingDragged
                  ? "border-blue-600 opacity-60 scale-95 ring-2 ring-blue-300"
                  : isDropTarget
                    ? "border-indigo-600 ring-2 ring-indigo-400 bg-indigo-50/40 scale-[1.02]"
                    : "border-gray-200 hover:border-blue-400"
              }`}
            >
              {/* Page Order Badge + Pointer Drag Handle */}
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onPointerDown={(e) => handleDragHandlePointerDown(idx, e)}
                    disabled={isConverting}
                    title={t("upload.drag_handle_hint", "Maintenir et glisser pour réordonner")}
                    aria-label={`Drag page ${idx + 1}`}
                    className="touch-none p-1 rounded-md bg-gray-100 hover:bg-blue-100 text-gray-500 hover:text-blue-700 cursor-grab active:cursor-grabbing transition"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-xs">
                    #{idx + 1}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveItem(item.id);
                  }}
                  disabled={isConverting}
                  aria-label={t("upload.remove_file", "Supprimer")}
                  className="w-6 h-6 rounded-full bg-gray-100 hover:bg-red-600 text-gray-600 hover:text-white flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Clickable Thumbnail (Opens Lightbox Flipper or assigns Tap-to-Order number) */}
              <button
                type="button"
                onClick={() => handleCardClick(idx)}
                disabled={isConverting}
                className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-gray-100 border border-gray-100 block cursor-pointer group/img focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent p-1.5 opacity-90 sm:opacity-0 sm:group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="text-[10px] font-semibold text-white">
                    {tapOrderMode
                      ? `${t("upload.assign_slot", "Placer en")} #${safeNextTapSlot}`
                      : t("upload.tap_to_flip", "Agrandir / Classer")}
                  </span>
                </div>
              </button>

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
          );
        })}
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
                {t("upload.pdf_ready", "PDF compressé prêt à être envoyé")} (
                {compressedResult.pageCount} p.)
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

      {/* Interactive Lightbox Image Flipper & Number Assigner */}
      {activeLightboxItem && safeLightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-sm flex flex-col justify-between p-3 sm:p-5 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2 text-white shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white text-xs font-bold">
                {t("upload.current_position", "Position actuelle :")} #{safeLightboxIdx + 1} /{" "}
                {items.length}
              </span>
              <span className="text-xs text-slate-300 truncate max-w-[180px] sm:max-w-xs">
                {activeLightboxItem.file.name}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer transition"
            >
              <X className="w-4 h-4" />
              <span>{t("card.close", "Fermer")}</span>
            </button>
          </div>

          {/* Center Image Viewer + Swipe */}
          <div
            className="flex-1 flex items-center justify-between gap-2 my-3 overflow-hidden relative"
            onTouchStart={(e) => {
              swipeStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = swipeStartXRef.current;
              const endX = e.changedTouches[0]?.clientX;
              swipeStartXRef.current = null;
              if (startX === null || endX === undefined) return;
              const delta = endX - startX;
              if (delta > 50 && safeLightboxIdx > 0) {
                setLightboxIdx(safeLightboxIdx - 1);
              } else if (delta < -50 && safeLightboxIdx < items.length - 1) {
                setLightboxIdx(safeLightboxIdx + 1);
              }
            }}
          >
            <button
              type="button"
              disabled={safeLightboxIdx === 0}
              onClick={() => setLightboxIdx(Math.max(0, safeLightboxIdx - 1))}
              className="p-2.5 sm:p-3 rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-25 cursor-pointer transition shrink-0"
              aria-label="Image précédente"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex-1 h-full flex items-center justify-center overflow-hidden">
              <img
                src={activeLightboxItem.previewUrl}
                alt={activeLightboxItem.file.name}
                className="max-w-full max-h-[62dvh] object-contain rounded-xl shadow-2xl border border-white/10"
              />
            </div>

            <button
              type="button"
              disabled={safeLightboxIdx === items.length - 1}
              onClick={() =>
                setLightboxIdx(Math.min(items.length - 1, safeLightboxIdx + 1))
              }
              className="p-2.5 sm:p-3 rounded-full bg-white/15 hover:bg-white/25 text-white disabled:opacity-25 cursor-pointer transition shrink-0"
              aria-label="Image suivante"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Bottom Step-by-Step Number Assignment Controls */}
          <div className="bg-slate-900 border border-white/15 rounded-2xl p-3 sm:p-4 space-y-3 shrink-0">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => handleAssignSlotInLightbox(safeLightboxTargetSlot)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-bold shadow-lg cursor-pointer transition"
              >
                <Check className="w-4 h-4" />
                <span>
                  {t("upload.set_as_page", "Définir comme Page")} #{safeLightboxTargetSlot}
                </span>
              </button>

              {safeLightboxIdx < items.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIdx(safeLightboxIdx + 1)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold cursor-pointer transition"
                >
                  <span>{t("upload.skip_next_image", "Passer à l'image suivante")}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Direct Number Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-[11px] text-slate-400 shrink-0 mr-1">
                {t("upload.or_choose_number", "Ou placer directement en :")}
              </span>
              {items.map((it, slotIdx) => {
                const slotNum = slotIdx + 1;
                const isCurrent = slotIdx === safeLightboxIdx;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => handleAssignSlotInLightbox(slotNum)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 cursor-pointer transition ${
                      isCurrent
                        ? "bg-blue-600 text-white ring-2 ring-blue-300"
                        : slotNum === safeLightboxTargetSlot
                          ? "bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500/40"
                          : "bg-white/10 text-slate-200 hover:bg-white/20"
                    }`}
                  >
                    #{slotNum}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
