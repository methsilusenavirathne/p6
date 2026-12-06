"use client";

import React, { useEffect, useRef, useState } from "react";
import { Maximize2, ZoomIn } from "lucide-react";

interface ScaledPaperViewportProps {
  /** Exact physical paper/column width in millimeters (e.g. 90, 186, or 210) */
  widthMm: number;
  /** Header label on the left of the toolbar */
  headerLeft: React.ReactNode;
  /** Optional extra controls rendered in the toolbar before zoom */
  toolbarControls?: React.ReactNode;
  /** Optional mm ruler or caption rendered above the sheet at 1:1 scale */
  sheetHeader?: React.ReactNode;
  /** Default mode: auto-fit to container width or fixed percentage */
  defaultFit?: boolean;
  /** Min/max zoom percentage */
  minZoom?: number;
  maxZoom?: number;
  maxHeightClass?: string;
  children: React.ReactNode;
}

// CSS reference pixel conversion: 1in = 25.4mm = 96px
const MM_TO_PX = 96 / 25.4;

export function ScaledPaperViewport({
  widthMm,
  headerLeft,
  toolbarControls,
  sheetHeader,
  defaultFit = true,
  minZoom = 45,
  maxZoom = 150,
  maxHeightClass = "max-h-[75vh]",
  children,
}: ScaledPaperViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const [viewportWidth, setViewportWidth] = useState<number>(0);
  const [contentSize, setContentSize] = useState<{ w: number; h: number }>({
    w: widthMm * MM_TO_PX,
    h: 320,
  });
  const [fitMode, setFitMode] = useState(defaultFit);
  const [manualZoom, setManualZoom] = useState(100);

  // Track available viewport width for automatic fit calculation
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      // Subtract 40px horizontal padding (20px each side)
      setViewportWidth(Math.max(200, el.clientWidth - 40));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track natural unscaled width & height of the inner physical paper block
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const update = () => {
      setContentSize({
        w: el.offsetWidth || widthMm * MM_TO_PX,
        h: el.offsetHeight || 200,
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [widthMm]);

  const naturalWidthPx = contentSize.w || widthMm * MM_TO_PX;

  // In Fit mode: shrink if wider than pane, cap at 110% for narrow 90mm MCQ columns
  const fitZoom =
    viewportWidth > 0
      ? Math.min(
          110,
          Math.max(minZoom, Math.floor((viewportWidth / naturalWidthPx) * 100))
        )
      : 100;

  const effectiveZoom = fitMode ? fitZoom : manualZoom;
  const scale = effectiveZoom / 100;

  const scaledWidth = Math.ceil(naturalWidthPx * scale);
  const scaledHeight = Math.ceil(contentSize.h * scale);

  return (
    <div className="rounded border border-rule bg-paper-3 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-surface px-4 py-2.5 text-xs">
        <div className="min-w-0">{headerLeft}</div>

        <div className="flex flex-wrap items-center gap-2.5">
          {toolbarControls}

          <button
            type="button"
            onClick={() => setFitMode(true)}
            title="Fit paper width to preview pane"
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium transition-colors duration-150 ${
              fitMode
                ? "border-ink bg-ink text-surface"
                : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
            }`}
          >
            <Maximize2 className="h-3 w-3" />
            Fit
          </button>

          <div className="flex items-center gap-1.5">
            <ZoomIn className="h-3.5 w-3.5 text-muted" />
            <input
              aria-label="Preview zoom"
              type="range"
              min={minZoom}
              max={maxZoom}
              step={5}
              value={effectiveZoom}
              onChange={(e) => {
                setFitMode(false);
                setManualZoom(Number(e.target.value));
              }}
              className="w-20 accent-[var(--color-accent)]"
            />
            <span className="w-10 text-right tabular-nums text-ink-2">
              {effectiveZoom}%
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable Drafting Mat — margin: 0 auto centers when smaller, scrolls cleanly from 0mm when wider */}
      <div
        ref={viewportRef}
        className={`overflow-auto p-5 min-h-[380px] ${maxHeightClass}`}
      >
        <div
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
            margin: "0 auto",
            position: "relative",
          }}
        >
          <div
            ref={contentRef}
            style={{
              width: `${widthMm}mm`,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              position: "absolute",
              top: 0,
              left: 0,
            }}
          >
            {sheetHeader}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
