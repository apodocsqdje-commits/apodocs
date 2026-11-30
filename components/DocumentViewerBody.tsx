"use client";

import { useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import PdfCanvasViewer from "./PdfCanvasViewer";

export default function DocumentViewerBody({
  fileUrl,
  fallbackUrl,
  downloadUrl,
  title,
  isImage,
  isFullscreen = false,
}: {
  fileUrl: string;
  fallbackUrl?: string;
  downloadUrl?: string;
  title: string;
  isImage: boolean;
  isFullscreen?: boolean;
}) {
  const [zoomed, setZoomed] = useState(false);

  return (
    <main
      className={`flex-grow overflow-auto flex items-center justify-center relative ${
        isFullscreen ? "bg-slate-950 p-1 sm:p-3" : "bg-slate-200/50 p-2 sm:p-5"
      }`}
    >
      {isImage ? (
        <div className="relative flex items-center justify-center w-full h-full">
          <img
            src={fileUrl}
            alt={title}
            onClick={() => setZoomed((z) => !z)}
            className={`object-contain shadow-md rounded-xl border transition-transform duration-200 cursor-zoom-in ${
              isFullscreen
                ? zoomed
                  ? "w-auto h-auto max-w-none max-h-none cursor-zoom-out border-white/10"
                  : "max-w-full max-h-full border-white/10"
                : zoomed
                  ? "w-auto h-auto max-w-none max-h-none cursor-zoom-out border-gray-200 bg-white"
                  : "w-auto h-auto max-w-[95%] sm:max-w-[82%] max-h-[82vh] border-gray-200 bg-white"
            }`}
          />

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="fixed bottom-4 right-4 z-20 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/70 hover:bg-black/85 text-white text-xs font-semibold backdrop-blur-sm shadow-lg cursor-pointer"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            <span>{zoomed ? "100%" : "Zoom"}</span>
          </button>
        </div>
      ) : (
        <div
          className={`relative overflow-hidden ${
            isFullscreen
              ? "w-full h-full rounded-lg"
              : "w-full sm:w-[92%] max-w-5xl h-[82vh] rounded-xl shadow-md border border-gray-300"
          }`}
        >
          <PdfCanvasViewer
            url={fileUrl}
            fallbackUrl={fallbackUrl}
            downloadUrl={downloadUrl}
            dark={isFullscreen}
          />
        </div>
      )}
    </main>
  );
}
