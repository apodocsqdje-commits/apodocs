import { PDFDocument } from "pdf-lib";

export type CompressionPreset = "compact" | "balanced" | "high";

export interface PdfConversionProgress {
  current: number;
  total: number;
  phase: "compressing" | "assembling";
}

export interface PdfConversionResult {
  file: File;
  pageCount: number;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
}

const A4_PORTRAIT: [number, number] = [595.28, 841.89];
const A4_LANDSCAPE: [number, number] = [841.89, 595.28];
const PAGE_MARGIN_PT = 12;
const MAX_SAFE_PDF_BYTES = 22 * 1024 * 1024;

function resolveCompressionSettings(
  count: number,
  preset: CompressionPreset
): { maxDim: number; quality: number } {
  if (preset === "compact") {
    return count > 60
      ? { maxDim: 1000, quality: 0.46 }
      : { maxDim: 1150, quality: 0.52 };
  }
  if (preset === "high") {
    return count > 25
      ? { maxDim: 1500, quality: 0.68 }
      : { maxDim: 1900, quality: 0.82 };
  }
  // balanced (default) — adapts automatically for 1..100+ images
  if (count <= 15) return { maxDim: 1550, quality: 0.72 };
  if (count <= 45) return { maxDim: 1320, quality: 0.62 };
  return { maxDim: 1120, quality: 0.52 };
}

async function decodeImageSource(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below for edge formats
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Failed to decode image: ${file.name}`));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

async function compressImageToJpegBytes(
  file: File,
  maxDim: number,
  quality: number
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const source = await decodeImageSource(file);
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
    const targetW = Math.max(1, Math.round(source.width * scale));
    const targetH = Math.max(1, Math.round(source.height * scale));

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }

    // White paper background prevents black boxes on transparent PNGs
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    source.draw(ctx, targetW, targetH);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to compress ${file.name}`))),
        "image/jpeg",
        quality
      );
    });

    const buffer = await blob.arrayBuffer();
    if (
      file.type === "image/jpeg" &&
      source.width <= maxDim &&
      source.height <= maxDim &&
      buffer.byteLength >= file.size
    ) {
      return {
        bytes: new Uint8Array(await file.arrayBuffer()),
        width: source.width,
        height: source.height,
      };
    }
    return { bytes: new Uint8Array(buffer), width: targetW, height: targetH };
  } finally {
    source.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function buildPdfFromImages(
  files: File[],
  maxDim: number,
  quality: number,
  onProgress?: (progress: PdfConversionProgress) => void
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    onProgress?.({ current: i + 1, total: files.length, phase: "compressing" });
    const { bytes, width, height } = await compressImageToJpegBytes(files[i], maxDim, quality);
    const jpgImage = await pdfDoc.embedJpg(bytes);

    const [pageW, pageH] = width > height ? A4_LANDSCAPE : A4_PORTRAIT;
    const page = pdfDoc.addPage([pageW, pageH]);

    const usableW = pageW - PAGE_MARGIN_PT * 2;
    const usableH = pageH - PAGE_MARGIN_PT * 2;
    const fitScale = Math.min(usableW / width, usableH / height);
    const drawW = width * fitScale;
    const drawH = height * fitScale;

    page.drawImage(jpgImage, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });

    // Yield briefly so mobile browsers keep the progress UI responsive for 50-100+ images
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  onProgress?.({ current: files.length, total: files.length, phase: "assembling" });
  return pdfDoc.save({ useObjectStreams: true });
}

function buildSafePdfFilename(rawTitle: string, firstFileName: string): string {
  const candidate = (rawTitle || firstFileName.replace(/\.[^.]+$/, "") || "document")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .slice(0, 80);
  return `${candidate || "document"}.pdf`;
}

/**
 * Compresses and merges one or many images (in their exact array order) into a single
 * lightweight PDF file, automatically tightening compression if the result approaches 25 MB.
 */
export async function convertImagesToCompressedPdf(
  files: File[],
  options: {
    preset?: CompressionPreset;
    title?: string;
    onProgress?: (progress: PdfConversionProgress) => void;
  } = {}
): Promise<PdfConversionResult> {
  if (files.length === 0) {
    throw new Error("No images provided");
  }

  const preset = options.preset ?? "balanced";
  const originalBytes = files.reduce((sum, f) => sum + f.size, 0);
  const { maxDim, quality } = resolveCompressionSettings(files.length, preset);

  let pdfBytes = await buildPdfFromImages(files, maxDim, quality, options.onProgress);

  // Safety pass for very large 80-120+ image batches so uploads stay safely under 25 MB
  if (pdfBytes.byteLength > MAX_SAFE_PDF_BYTES) {
    pdfBytes = await buildPdfFromImages(files, 960, 0.42, options.onProgress);
  }

  const fileName = buildSafePdfFilename(options.title ?? "", files[0].name);
  const pdfCopy = new Uint8Array(pdfBytes.byteLength);
  pdfCopy.set(pdfBytes);
  const pdfFile = new File([pdfCopy.buffer], fileName, {
    type: "application/pdf",
    lastModified: Date.now(),
  });

  const compressedBytes = pdfFile.size;
  const savedPercent =
    originalBytes > 0
      ? Math.max(0, Math.round(((originalBytes - compressedBytes) / originalBytes) * 100))
      : 0;

  return {
    file: pdfFile,
    pageCount: files.length,
    originalBytes,
    compressedBytes,
    savedPercent,
  };
}
