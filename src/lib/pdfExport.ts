"use client";

import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

export interface PdfExportOptions {
  filename: string;
  container?: HTMLElement | null;
  onProgress?: (current: number, total: number) => void;
}

function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  return cleaned || "exam-paper";
}

/**
 * Exports every `[data-pdf-page="true"]` sheet inside the container (or document)
 * directly to a print-ready 210mm x 297mm A4 PDF that matches the rendered screen view 1:1.
 */
export async function exportPagesToPdf({
  filename,
  container,
  onProgress,
}: PdfExportOptions): Promise<void> {
  if (typeof document === "undefined") return;

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const root = container ?? document;
  const pageNodes = Array.from(
    root.querySelectorAll<HTMLElement>('[data-pdf-page="true"]')
  );

  if (pageNodes.length === 0) {
    throw new Error("No A4 pages found to export.");
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const A4_W_MM = 210;
  const A4_H_MM = 297;
  let pdfPageCount = 0;

  for (let i = 0; i < pageNodes.length; i++) {
    const el = pageNodes[i];
    onProgress?.(i + 1, pageNodes.length);

    const width = el.offsetWidth;
    const height = el.offsetHeight;

    const dataUrl = await toPng(el, {
      pixelRatio: 2.5,
      backgroundColor: "#ffffff",
      width,
      height,
      style: {
        margin: "0",
        boxShadow: "none",
        transform: "none",
      },
    });

    const renderedHeightMm = (height / width) * A4_W_MM;

    // Discrete A4 pages fit 1:1 on a single PDF page; taller answer-key sheets slice cleanly
    if (renderedHeightMm <= A4_H_MM + 4) {
      if (pdfPageCount > 0) pdf.addPage("a4", "portrait");
      pdf.addImage(
        dataUrl,
        "PNG",
        0,
        0,
        A4_W_MM,
        Math.min(A4_H_MM, renderedHeightMm),
        undefined,
        "FAST"
      );
      pdfPageCount++;
    } else {
      let yOffsetMm = 0;
      while (yOffsetMm < renderedHeightMm - 1) {
        if (pdfPageCount > 0) pdf.addPage("a4", "portrait");
        pdf.addImage(
          dataUrl,
          "PNG",
          0,
          -yOffsetMm,
          A4_W_MM,
          renderedHeightMm,
          undefined,
          "FAST"
        );
        yOffsetMm += A4_H_MM;
        pdfPageCount++;
      }
    }
  }

  const safeName = sanitizeFilename(filename);
  pdf.save(safeName.endsWith(".pdf") ? safeName : `${safeName}.pdf`);
}
