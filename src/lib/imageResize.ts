export type ImageResizePreset = 0 | 800 | 1200 | 1600;

export interface ResizeImageResult {
  file: File;
  originalKb: number;
  finalKb: number;
  resized: boolean;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image."));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Resizes/compresses large raster images (PNG/JPEG/WebP) in the browser before upload.
 * Keeps SVGs and GIFs untouched, preserves aspect ratio, and never returns a larger file
 * than the original.
 */
export async function resizeImageFile(
  file: File,
  maxWidthPx: number
): Promise<ResizeImageResult> {
  const originalKb = Math.max(1, Math.round(file.size / 1024));

  if (
    maxWidthPx <= 0 ||
    typeof document === "undefined" ||
    file.type === "image/svg+xml" ||
    file.type === "image/gif"
  ) {
    return { file, originalKb, finalKb: originalKb, resized: false };
  }

  try {
    const img = await loadImageElement(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      return { file, originalKb, finalKb: originalKb, resized: false };
    }

    const scale = srcW > maxWidthPx ? maxWidthPx / srcW : 1;
    const shouldReencode = scale < 1 || file.size > 300 * 1024;
    if (!shouldReencode) {
      return { file, originalKb, finalKb: originalKb, resized: false };
    }

    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { file, originalKb, finalKb: originalKb, resized: false };
    }

    // White backdrop preserves clean lines when printed with mix-blend-mode: multiply
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP for sharp diagrams at small file size; fall back to JPEG
    let blob = await canvasToBlob(canvas, "image/webp", 0.88);
    let outExt = "webp";
    let outMime = "image/webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.88);
      outExt = "jpg";
      outMime = "image/jpeg";
    }

    if (!blob || blob.size >= file.size) {
      return { file, originalKb, finalKb: originalKb, resized: false };
    }

    const baseName = (file.name || "diagram").replace(/\.[^.]+$/, "");
    const resizedFile = new File([blob], `${baseName}.${outExt}`, {
      type: outMime,
    });
    const finalKb = Math.max(1, Math.round(resizedFile.size / 1024));

    return {
      file: resizedFile,
      originalKb,
      finalKb,
      resized: true,
    };
  } catch {
    return { file, originalKb, finalKb: originalKb, resized: false };
  }
}
