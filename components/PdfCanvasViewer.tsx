"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Loader2, ZoomIn, ZoomOut, RotateCcw, AlertCircle, Download } from "lucide-react";

interface PdfCanvasViewerProps {
  /** Primary URL (direct Cloudinary CDN supports HTTP 206 range streaming!) */
  url: string;
  /** Same-origin proxy fallback if direct CDN fails */
  fallbackUrl?: string;
  downloadUrl?: string;
  dark?: boolean;
}

export default function PdfCanvasViewer({
  url,
  fallbackUrl,
  downloadUrl,
  dark = false,
}: PdfCanvasViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pagesHostRef = useRef<HTMLDivElement>(null);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.1);
  const [loading, setLoading] = useState(true);
  const [loadProgressPct, setLoadProgressPct] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renderVersion, setRenderVersion] = useState(0);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

  // Open PDF using HTTP Range requests on direct CDN URL (fast page-1 display),
  // falling back cleanly to same-origin proxy only if direct streaming fails.
  useEffect(() => {
    let cancelled = false;
    let activeTask: { destroy?: () => Promise<void> } | null = null;

    const openWithPdfJs = async (targetUrl: string, allowRange: boolean) => {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

      const task = pdfjsLib.getDocument({
        url: targetUrl,
        disableRange: !allowRange,
        disableStream: !allowRange,
        rangeChunkSize: 262144, // 256 KB range chunks so Page 1 renders immediately on 10+ MB PDFs
      });
      activeTask = task;

      task.onProgress = (p: { loaded: number; total?: number }) => {
        if (!cancelled && p.total && p.total > 0) {
          setLoadProgressPct(Math.min(99, Math.round((p.loaded / p.total) * 100)));
        }
      };

      return await task.promise;
    };

    const loadPdf = async () => {
      setLoading(true);
      setLoadProgressPct(null);
      setError(null);
      setNumPages(0);
      pdfDocRef.current = null;

      try {
        let pdfDoc: PDFDocumentProxy;
        try {
          pdfDoc = await openWithPdfJs(url, true);
        } catch (primaryErr) {
          if (!fallbackUrl || fallbackUrl === url || cancelled) {
            throw primaryErr;
          }
          console.warn("Direct CDN PDF range load failed, retrying via proxy:", primaryErr);
          const res = await fetch(fallbackUrl);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buffer = await res.arrayBuffer();
          if (cancelled) return;
          const pdfjsLib = await import("pdfjs-dist");
          pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
          pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
        }

        if (cancelled) {
          void pdfDoc.cleanup();
          return;
        }

        pdfDocRef.current = pdfDoc;
        setNumPages(pdfDoc.numPages);
        setRenderVersion((v) => v + 1);
      } catch (err) {
        if (!cancelled) {
          console.error("PDF viewer load error:", err);
          setError("Impossible d'afficher l'aperçu PDF directement dans ce navigateur.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setLoadProgressPct(null);
        }
      }
    };

    void loadPdf();

    return () => {
      cancelled = true;
      if (activeTask?.destroy) {
        void activeTask.destroy().catch(() => {});
      }
      if (pdfDocRef.current) {
        void pdfDocRef.current.cleanup();
        pdfDocRef.current = null;
      }
    };
  }, [url, fallbackUrl]);

  // Progressive lazy page rendering: immediately render pages 1-2, render remaining pages on scroll
  useEffect(() => {
    const pdfDoc = pdfDocRef.current;
    const host = pagesHostRef.current;
    const scrollRoot = scrollContainerRef.current;
    if (!pdfDoc || !host || numPages === 0) return;

    let cancelled = false;
    host.innerHTML = "";
    const renderedPages = new Set<number>();
    const renderingPages = new Set<number>();

    const containerWidth = Math.max(280, (scrollRoot?.clientWidth || host.clientWidth || 640) - 24);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const placeholders: HTMLDivElement[] = [];

    const renderSinglePage = async (pageNum: number) => {
      if (cancelled || renderedPages.has(pageNum) || renderingPages.has(pageNum)) return;
      renderingPages.add(pageNum);
      try {
        const slot = placeholders[pageNum - 1];
        if (!slot) return;

        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(1.5, containerWidth / baseViewport.width);
        const displayScale = fitScale * scale;
        const viewport = page.getViewport({ scale: displayScale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(viewport.width * dpr));
        canvas.height = Math.max(1, Math.round(viewport.height * dpr));
        canvas.style.width = `${Math.round(viewport.width)}px`;
        canvas.style.height = `${Math.round(viewport.height)}px`;
        canvas.className =
          "bg-white rounded-lg shadow-md border border-black/10 max-w-full h-auto";

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.save();
        ctx.scale(dpr, dpr);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        ctx.restore();

        if (cancelled) return;
        slot.style.minHeight = "";
        slot.style.width = "";
        slot.className = "flex flex-col items-center w-full";
        slot.innerHTML = "";
        slot.appendChild(canvas);

        renderedPages.add(pageNum);
      } catch (err) {
        console.warn(`Failed to render page ${pageNum}:`, err);
      } finally {
        renderingPages.delete(pageNum);
      }
    };

    // Build placeholder containers for all pages so scrollbar & order stay stable
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const wrapper = document.createElement("div");
      wrapper.className = "flex flex-col items-center mb-4 last:mb-0 w-full";

      const pageSlot = document.createElement("div");
      pageSlot.dataset.pageNum = String(pageNum);
      pageSlot.className = dark
        ? "flex items-center justify-center rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-400 w-full max-w-2xl min-h-[420px]"
        : "flex items-center justify-center rounded-lg bg-white border border-gray-200 text-xs text-gray-400 w-full max-w-2xl min-h-[420px]";
      pageSlot.textContent = `Page ${pageNum}...`;

      const caption = document.createElement("span");
      caption.className = dark
        ? "text-[10px] font-semibold text-slate-400 mt-1.5"
        : "text-[10px] font-semibold text-gray-500 mt-1.5";
      caption.textContent = `${pageNum} / ${numPages}`;

      wrapper.appendChild(pageSlot);
      wrapper.appendChild(caption);
      host.appendChild(wrapper);
      placeholders.push(pageSlot);
    }

    // Eagerly render pages 1 and 2 immediately
    void renderSinglePage(1).then(() => {
      if (!cancelled && numPages >= 2) {
        void renderSinglePage(2);
      }
    });

    // Lazy render remaining pages as user scrolls near them
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && numPages > 2) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement;
              const pageNum = Number(target.dataset.pageNum);
              if (pageNum) {
                void renderSinglePage(pageNum);
                observer?.unobserve(target);
              }
            }
          }
        },
        {
          root: scrollRoot,
          rootMargin: "700px 0px",
        }
      );

      for (let i = 2; i < placeholders.length; i++) {
        observer.observe(placeholders[i]);
      }
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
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
          {loading
            ? loadProgressPct !== null
              ? `Chargement... ${loadProgressPct}%`
              : "Chargement..."
            : `${numPages} page${numPages > 1 ? "s" : ""}`}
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
      <div ref={scrollContainerRef} className="flex-1 overflow-auto p-3 sm:p-4 relative">
        {loading && (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-xs font-semibold opacity-75">
              {loadProgressPct !== null
                ? `Rendu du document PDF... ${loadProgressPct}%`
                : "Rendu du document PDF..."}
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center gap-3 text-center p-4">
            <AlertCircle className="w-8 h-8 text-amber-500" />
            <p className="text-xs sm:text-sm font-medium max-w-sm">{error}</p>
            {(downloadUrl || fallbackUrl || url) && (
              <a
                href={downloadUrl || fallbackUrl || url}
                download
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Télécharger le PDF</span>
              </a>
            )}
          </div>
        )}

        <div ref={pagesHostRef} className={loading || error ? "hidden" : "w-full"} />
      </div>
    </div>
  );
}
