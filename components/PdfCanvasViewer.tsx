"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Loader2, ZoomIn, ZoomOut, RotateCcw, AlertCircle, Download } from "lucide-react";

interface PdfCanvasViewerProps {
  url: string;
  downloadUrl?: string;
  dark?: boolean;
}

export default function PdfCanvasViewer({
  url,
  downloadUrl,
  dark = false,
}: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renderVersion, setRenderVersion] = useState(0);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

  // Load PDF bytes cleanly once per URL change
  useEffect(() => {
    let cancelled = false;

    const loadPdf = async () => {
      setLoading(true);
      setError(null);
      setNumPages(0);
      pdfDocRef.current = null;

      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        pdfDocRef.current = pdfDoc;
        setNumPages(pdfDoc.numPages);
        setRenderVersion((v) => v + 1);
      } catch (err) {
        if (!cancelled) {
          console.error("PDF viewer load error:", err);
          setError("Impossible d'afficher l'aperçu PDF directement dans ce navigateur.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
    };
  }, [url]);

  // Render pages onto stacked canvases whenever PDF or zoom changes
  useEffect(() => {
    const pdfDoc = pdfDocRef.current;
    const container = containerRef.current;
    if (!pdfDoc || !container || numPages === 0) return;

    let cancelled = false;
    container.innerHTML = "";

    const renderPages = async () => {
      const containerWidth = Math.max(280, container.clientWidth - 24);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        if (cancelled) return;

        const page = await pdfDoc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(1.5, containerWidth / baseViewport.width);
        const displayScale = fitScale * scale;
        const viewport = page.getViewport({ scale: displayScale });

        const wrapper = document.createElement("div");
        wrapper.className =
          "flex flex-col items-center mb-4 last:mb-0 w-full";

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(viewport.width * dpr));
        canvas.height = Math.max(1, Math.round(viewport.height * dpr));
        canvas.style.width = `${Math.round(viewport.width)}px`;
        canvas.style.height = `${Math.round(viewport.height)}px`;
        canvas.className =
          "bg-white rounded-lg shadow-md border border-black/10 max-w-full h-auto";

        const ctx = canvas.getContext("2d");
        if (!ctx) continue;

        ctx.save();
        ctx.scale(dpr, dpr);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        ctx.restore();

        const caption = document.createElement("span");
        caption.className = dark
          ? "text-[10px] font-semibold text-slate-400 mt-1.5"
          : "text-[10px] font-semibold text-gray-500 mt-1.5";
        caption.textContent = `${pageNum} / ${numPages}`;

        wrapper.appendChild(canvas);
        wrapper.appendChild(caption);
        container.appendChild(wrapper);
      }
    };

    void renderPages();

    return () => {
      cancelled = true;
    };
  }, [numPages, scale, renderVersion, dark]);

  return (
    <div
      className={`w-full h-full flex flex-col overflow-hidden ${
        dark ? "bg-slate-950 text-white" : "bg-slate-100 text-gray-800"
      }`}
    >
      {/* Controls Bar */}
      <div
        className={`px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${
          dark
            ? "bg-slate-900/90 border-white/10 text-white"
            : "bg-white border-gray-200 text-gray-700"
        }`}
      >
        <span className="text-xs font-semibold">
          {loading ? "Chargement..." : `${numPages} page${numPages > 1 ? "s" : ""}`}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition ${
              dark
                ? "border-white/15 bg-white/10 hover:bg-white/20"
                : "border-gray-200 bg-gray-50 hover:bg-gray-100"
            }`}
            aria-label="Zoom arrière"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <span className="text-[11px] font-mono px-1.5 min-w-[44px] text-center">
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))}
            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition ${
              dark
                ? "border-white/15 bg-white/10 hover:bg-white/20"
                : "border-gray-200 bg-gray-50 hover:bg-gray-100"
            }`}
            aria-label="Zoom avant"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {scale !== 1.1 && (
            <button
              type="button"
              onClick={() => setScale(1.1)}
              className={`p-1.5 rounded-lg border text-xs cursor-pointer transition ${
                dark
                  ? "border-white/15 bg-white/10 hover:bg-white/20"
                  : "border-gray-200 bg-gray-50 hover:bg-gray-100"
              }`}
              title="Réinitialiser le zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Rendered Pages */}
      <div className="flex-1 overflow-auto p-3 sm:p-4 relative">
        {loading && (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs font-semibold opacity-75">
              Rendu du document PDF...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-3 text-center p-4">
            <AlertCircle className="w-8 h-8 text-amber-500" />
            <p className="text-xs sm:text-sm font-medium max-w-sm">{error}</p>
            {(downloadUrl || url) && (
              <a
                href={downloadUrl || url}
                download
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger le PDF</span>
              </a>
            )}
          </div>
        )}

        <div ref={containerRef} className={loading || error ? "hidden" : "w-full"} />
      </div>
    </div>
  );
}
