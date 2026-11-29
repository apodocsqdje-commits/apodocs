import { PDFDocument } from "pdf-lib";

export type EnhancementMode = "clarity" | "scan";

export interface EnhanceProgress {
  current: number;
  total: number;
  phase: "loading" | "enhancing" | "assembling";
}

export interface EnhancedPreviewResult {
  file: File;
  originalBytes: number;
  enhancedBytes: number;
  beforePreviewUrl: string;
  afterPreviewUrl: string;
  pageCount: number;
}

const A4_PORTRAIT: [number, number] = [595.28, 841.89];
const A4_LANDSCAPE: [number, number] = [841.89, 595.28];
const PAGE_MARGIN_PT = 10;
const MAX_SAFE_BYTES = 24 * 1024 * 1024;

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

/**
 * Applies contrast stretch / adaptive paper normalization plus a 3x3 unsharp mask
 * to make faint/blurry scanned text crisp without blowing up output file size.
 */
function enhanceCanvasPixels(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: EnhancementMode
): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const src = imageData.data;
  const adjusted = new Uint8ClampedArray(src.length);

  // Contrast & tone pass
  const contrastFactor = mode === "scan" ? 1.42 : 1.2;
  const whiteLift = mode === "scan" ? 18 : 8;

  for (let i = 0; i < src.length; i += 4) {
    let r = src[i];
    let g = src[i + 1];
    let b = src[i + 2];

    if (mode === "scan") {
      // Gently whiten washed-out gray paper backgrounds while darkening ink
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > 185) {
        const boost = Math.min(255 - luma, whiteLift * ((luma - 185) / 70));
        r += boost;
        g += boost;
        b += boost;
      }
    } else {
      r += whiteLift * 0.35;
      g += whiteLift * 0.35;
      b += whiteLift * 0.35;
    }

    adjusted[i] = clampByte((r - 128) * contrastFactor + 128);
    adjusted[i + 1] = clampByte((g - 128) * contrastFactor + 128);
    adjusted[i + 2] = clampByte((b - 128) * contrastFactor + 128);
    adjusted[i + 3] = 255;
  }

  // 3x3 Unsharp-mask sharpening pass (`center * (1 + 4a) - neighbors * a`)
  const out = new Uint8ClampedArray(adjusted);
  const amount = mode === "scan" ? 0.55 : 0.42;
  const centerWeight = 1 + 4 * amount;
  const rowStride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const yOff = y * rowStride;
    for (let x = 1; x < width - 1; x++) {
      const idx = yOff + x * 4;
      const top = idx - rowStride;
      const bottom = idx + rowStride;
      const left = idx - 4;
      const right = idx + 4;

      for (let c = 0; c < 3; c++) {
        const val =
          adjusted[idx + c] * centerWeight -
          (adjusted[top + c] +
            adjusted[bottom + c] +
            adjusted[left + c] +
            adjusted[right + c]) *
            amount;
        out[idx + c] = clampByte(val);
      }
      out[idx + 3] = 255;
    }
  }

  imageData.data.set(out);
  ctx.putImageData(imageData, 0, 0);
}

async function canvasToJpegBytes(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas JPEG encoding failed"))),
      "image/jpeg",
      quality
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Enhances either a single image document or every page of a PDF document in-browser
 * using same-origin `/api/documents/{id}/download?inline=1` to avoid CORS canvas taint.
 */
export async function generateEnhancedDocument(params: {
  documentId: string;
  title: string;
  isPdf: boolean;
  mode: EnhancementMode;
  onProgress?: (progress: EnhanceProgress) => void;
}): Promise<EnhancedPreviewResult> {
  const { documentId, title, isPdf, mode, onProgress } = params;
  onProgress?.({ current: 0, total: 1, phase: "loading" });

  const response = await fetch(`/api/documents/${documentId}/download?inline=1`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Impossible de charger le fichier source (HTTP ${response.status}).`);
  }

  const sourceBuffer = await response.arrayBuffer();
  const originalBytes = sourceBuffer.byteLength;
  const safeBaseName =
    title
      .trim()
      .replace(/[\\/:*?"<>|]+/g, "-")
      .slice(0, 64) || "document";

  if (!isPdf) {
    const sourceBlob = new Blob([sourceBuffer], {
      type: response.headers.get("content-type") || "image/jpeg",
    });
    const beforePreviewUrl = URL.createObjectURL(sourceBlob);

    const bitmap = await createImageBitmap(sourceBlob, {
      imageOrientation: "from-image",
    });

    const maxDim = Math.min(1800, Math.max(bitmap.width, bitmap.height) * 1.25);
    const scale = maxDim / Math.max(bitmap.width, bitmap.height);
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      bitmap.close();
      URL.revokeObjectURL(beforePreviewUrl);
      throw new Error("Contexte Canvas 2D indisponible.");
    }

    onProgress?.({ current: 1, total: 1, phase: "enhancing" });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    enhanceCanvasPixels(ctx, targetW, targetH, mode);

    // Target balanced size: don't exceed ~1.25x original if original was already decent
    let quality = 0.78;
    let bytes = await canvasToJpegBytes(canvas, quality);
    if (bytes.byteLength > originalBytes * 1.3 && bytes.byteLength > 350 * 1024) {
      quality = 0.66;
      bytes = await canvasToJpegBytes(canvas, quality);
    }
    canvas.width = 0;
    canvas.height = 0;

    const outBlob = new Blob([bytes.buffer as ArrayBuffer], { type: "image/jpeg" });
    const afterPreviewUrl = URL.createObjectURL(outBlob);
    const outFile = new File([outBlob], `${safeBaseName}-enhanced.jpg`, {
      type: "image/jpeg",
    });

    return {
      file: outFile,
      originalBytes,
      enhancedBytes: outFile.size,
      beforePreviewUrl,
      afterPreviewUrl,
      pageCount: 1,
    };
  }

  // PDF multi-page enhancement via pdfjs-dist + pdf-lib
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(sourceBuffer) });
  const pdfSource = await loadingTask.promise;
  const pageCount = pdfSource.numPages;

  // Choose page quality & resolution proportional to page count + source size to keep output lean
  const targetMaxDim = pageCount <= 8 ? 1600 : pageCount <= 25 ? 1350 : 1120;
  const jpegQuality = pageCount <= 10 ? 0.74 : pageCount <= 30 ? 0.64 : 0.56;

  const outPdf = await PDFDocument.create();
  let beforePreviewUrl = "";
  let afterPreviewUrl = "";

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    onProgress?.({ current: pageNum, total: pageCount, phase: "enhancing" });

    const page = await pdfSource.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderScale = Math.min(
      2.4,
      Math.max(1.2, targetMaxDim / Math.max(baseViewport.width, baseViewport.height))
    );
    const viewport = page.getViewport({ scale: renderScale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Contexte Canvas 2D indisponible.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    // Capture page 1 "before" comparison preview
    if (pageNum === 1) {
      beforePreviewUrl = canvas.toDataURL("image/jpeg", 0.75);
    }

    enhanceCanvasPixels(ctx, canvas.width, canvas.height, mode);

    if (pageNum === 1) {
      afterPreviewUrl = canvas.toDataURL("image/jpeg", 0.8);
    }

    const jpgBytes = await canvasToJpegBytes(canvas, jpegQuality);
    const jpgImg = await outPdf.embedJpg(jpgBytes);
    const [pageW, pageH] =
      canvas.width > canvas.height ? A4_LANDSCAPE : A4_PORTRAIT;
    const outPage = outPdf.addPage([pageW, pageH]);
    const usableW = pageW - PAGE_MARGIN_PT * 2;
    const usableH = pageH - PAGE_MARGIN_PT * 2;
    const fitScale = Math.min(usableW / canvas.width, usableH / canvas.height);
    const drawW = canvas.width * fitScale;
    const drawH = canvas.height * fitScale;

    outPage.drawImage(jpgImg, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });

    canvas.width = 0;
    canvas.height = 0;
    await new Promise((r) => setTimeout(r, 0));
  }

  onProgress?.({ current: pageCount, total: pageCount, phase: "assembling" });
  const pdfBytes = await outPdf.save({ useObjectStreams: true });

  if (pdfBytes.byteLength > MAX_SAFE_BYTES) {
    throw new Error(
      "Le PDF amélioré dépasse la taille maximale de 24 Mo. Essayez sur moins de pages."
    );
  }

  const outBlob = new Blob([pdfBytes.buffer as ArrayBuffer], {
    type: "application/pdf",
  });
  const outFile = new File([outBlob], `${safeBaseName}-enhanced.pdf`, {
    type: "application/pdf",
  });

  return {
    file: outFile,
    originalBytes,
    enhancedBytes: outFile.size,
    beforePreviewUrl,
    afterPreviewUrl,
    pageCount,
  };
}
