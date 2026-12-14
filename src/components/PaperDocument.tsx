"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  PaperHeaderConfig,
  PaperLayoutConfig,
  PaperQuestionDTO,
  PaperType,
} from "@/lib/types";
import { buildPaperSegments, type PaperSegment } from "@/lib/paperSegments";
import { PaperHeaderBlock } from "./PaperHeaderBlock";
import { QuestionRenderer } from "./QuestionRenderer";

interface PaperDocumentProps {
  title: string;
  paperType: PaperType;
  headerConfig: PaperHeaderConfig;
  layoutConfig: PaperLayoutConfig;
  items: PaperQuestionDTO[];
  isScreenPreview?: boolean;
  onPageCountChange?: (count: number) => void;
}

interface SingleColPage {
  kind: "single";
  indices: number[];
  rawItemsPx: number;
  isFirstPage: boolean;
}

interface TwoColPage {
  kind: "two";
  left: number[];
  right: number[];
  leftRawPx: number;
  rightRawPx: number;
  isFirstPage: boolean;
}

type PaginatedPage = SingleColPage | TwoColPage;

const BODY_HEIGHT_MM = 248; // 297 - 20 outer - 7 topbar - 6.5 footer - 7.5 pad - 8 safety
const SINGLE_COL_WIDTH_MM = 180;
const TWO_COL_WIDTH_MM = 87.5;
const SAME_QUESTION_GAP_MM = 1.6;

function getBaseGapMm(spacing: PaperLayoutConfig["spacing"]): number {
  if (spacing === "compact") return 3.2;
  if (spacing === "airy") return 8.2;
  return 5.2;
}

function computeExtraInterQuestionGapPx(
  indices: number[],
  segments: PaperSegment[],
  rawItemsPx: number,
  budgetPx: number,
  baseGapPx: number,
  sameGapPx: number,
  mmToPx: number,
  enableJustify: boolean,
  isLastBlock: boolean
): number {
  if (!enableJustify || isLastBlock || indices.length < 2 || budgetPx <= 0) {
    return 0;
  }
  let interCount = 0;
  let intraCount = 0;
  for (let i = 1; i < indices.length; i++) {
    const prev = segments[indices[i - 1]];
    const curr = segments[indices[i]];
    if (prev && curr && prev.questionKey === curr.questionKey) {
      intraCount++;
    } else {
      interCount++;
    }
  }
  if (interCount === 0) return 0;

  const baseTotalGaps = interCount * baseGapPx + intraCount * sameGapPx;
  const remaining = budgetPx - rawItemsPx - baseTotalGaps;
  if (remaining <= 0) return 0;

  // Keep vertical distribution subtle (at most +3.5mm over base gap between different questions)
  const idealExtra = remaining / interCount;
  return Math.min(idealExtra, 3.5 * mmToPx);
}

export const PaperDocument = memo(function PaperDocument({
  title,
  paperType,
  headerConfig,
  layoutConfig,
  items,
  onPageCountChange,
}: PaperDocumentProps) {
  const fontClass =
    layoutConfig.fontFamily === "noto"
      ? "paper-font-noto"
      : "paper-font-abhaya";

  const justifyTextClass =
    layoutConfig.justifyText !== false ? "paper-justify-text" : "";

  const useTwoColumns = layoutConfig.columnCount === 2;
  const enableVerticalJustify = layoutConfig.verticalJustify !== false;
  const autoOptionColumns = layoutConfig.autoOptionColumns === true;
  const baseGapMm = getBaseGapMm(layoutConfig.spacing);

  // Split tall essays into flowable segments while keeping MCQs atomic
  const segments = useMemo(() => buildPaperSegments(items), [items]);

  const rulerRef = useRef<HTMLDivElement>(null);
  const headerMeasureRef = useRef<HTMLDivElement>(null);
  const itemsMeasureRef = useRef<HTMLDivElement>(null);

  const [metrics, setMetrics] = useState<{
    budgetPx: number;
    mmToPx: number;
    headerPx: number;
    segHeights: number[];
  } | null>(null);

  const measureAll = useCallback(() => {
    const rulerEl = rulerRef.current;
    const headerEl = headerMeasureRef.current;
    const itemsEl = itemsMeasureRef.current;
    if (!rulerEl || !headerEl || !itemsEl) return;

    const budgetPx = rulerEl.getBoundingClientRect().height;
    if (budgetPx <= 0) return;

    const mmToPx = budgetPx / BODY_HEIGHT_MM;
    const headerPx = headerEl.getBoundingClientRect().height;

    const segNodes = itemsEl.querySelectorAll<HTMLElement>("[data-seg-idx]");
    const segHeights: number[] = [];
    segNodes.forEach((node) => {
      const idx = Number(node.dataset.segIdx);
      segHeights[idx] = node.getBoundingClientRect().height;
    });

    setMetrics((prev) => {
      if (
        prev &&
        Math.abs(prev.budgetPx - budgetPx) < 0.5 &&
        Math.abs(prev.headerPx - headerPx) < 0.5 &&
        prev.segHeights.length === segHeights.length &&
        prev.segHeights.every((h, i) => Math.abs(h - (segHeights[i] ?? 0)) < 0.5)
      ) {
        return prev;
      }
      return { budgetPx, mmToPx, headerPx, segHeights };
    });
  }, []);

  useLayoutEffect(() => {
    measureAll();
  }, [
    measureAll,
    segments,
    headerConfig,
    layoutConfig.fontFamily,
    layoutConfig.fontSizePt,
    layoutConfig.spacing,
    layoutConfig.columnCount,
    layoutConfig.justifyText,
    layoutConfig.autoOptionColumns,
    paperType,
    title,
  ]);

  useEffect(() => {
    let active = true;
    const rafId = requestAnimationFrame(() => {
      if (active) measureAll();
    });

    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) measureAll();
      });
    }

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (active) measureAll();
          })
        : null;

    if (ro) {
      if (headerMeasureRef.current) ro.observe(headerMeasureRef.current);
      if (itemsMeasureRef.current) ro.observe(itemsMeasureRef.current);
    }

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [measureAll]);

  const pages: PaginatedPage[] = useMemo(() => {
    if (segments.length === 0) {
      return [
        {
          kind: "single",
          indices: [],
          rawItemsPx: 0,
          isFirstPage: true,
        },
      ];
    }

    if (!metrics || metrics.segHeights.length !== segments.length) {
      return [
        {
          kind: "single",
          indices: segments.map((_, i) => i),
          rawItemsPx: 0,
          isFirstPage: true,
        },
      ];
    }

    const { budgetPx, mmToPx, headerPx, segHeights } = metrics;
    const baseGapPx = baseGapMm * mmToPx;
    const sameGapPx = SAME_QUESTION_GAP_MM * mmToPx;

    const getGapBefore = (colIndices: number[], nextIdx: number) => {
      if (colIndices.length === 0) return 0;
      const prevSeg = segments[colIndices[colIndices.length - 1]];
      const nextSeg = segments[nextIdx];
      return prevSeg.questionKey === nextSeg.questionKey
        ? sameGapPx
        : baseGapPx;
    };

    if (!useTwoColumns) {
      const result: SingleColPage[] = [];
      let currentIndices: number[] = [];
      let currentUsedPx = headerPx;
      let currentRawPx = 0;
      let isFirstPage = true;

      const flushPage = () => {
        result.push({
          kind: "single",
          indices: currentIndices,
          rawItemsPx: currentRawPx,
          isFirstPage,
        });
        currentIndices = [];
        currentUsedPx = 0;
        currentRawPx = 0;
        isFirstPage = false;
      };

      for (let i = 0; i < segments.length; i++) {
        const h = segHeights[i] ?? 0;
        const forcedPageBreak = segments[i].manualBreakBefore === "PAGE_BREAK";

        if (forcedPageBreak && (currentIndices.length > 0 || !isFirstPage)) {
          flushPage();
        }

        const gapNeeded = getGapBefore(currentIndices, i);
        const fits = currentUsedPx + gapNeeded + h <= budgetPx;

        if (!fits && currentIndices.length > 0) {
          flushPage();
        }

        const appliedGap = getGapBefore(currentIndices, i);
        currentIndices.push(i);
        currentRawPx += h;
        currentUsedPx += appliedGap + h;
      }

      if (currentIndices.length > 0 || result.length === 0) {
        flushPage();
      }

      return result;
    }

    // 2-column discrete pagination (left col -> right col -> next A4 page)
    const result: TwoColPage[] = [];
    let left: number[] = [];
    let right: number[] = [];
    let leftUsed = 0;
    let rightUsed = 0;
    let leftRaw = 0;
    let rightRaw = 0;
    let isFirstPage = true;
    let activeCol: "left" | "right" = "left";

    const getColBudget = (first: boolean) =>
      Math.max(80, budgetPx - (first ? headerPx : 0));

    const flushTwoColPage = () => {
      result.push({
        kind: "two",
        left,
        right,
        leftRawPx: leftRaw,
        rightRawPx: rightRaw,
        isFirstPage,
      });
      left = [];
      right = [];
      leftUsed = 0;
      rightUsed = 0;
      leftRaw = 0;
      rightRaw = 0;
      isFirstPage = false;
      activeCol = "left";
    };

    for (let i = 0; i < segments.length; i++) {
      const h = segHeights[i] ?? 0;
      const brk = segments[i].manualBreakBefore;

      if (brk === "PAGE_BREAK" && (left.length > 0 || right.length > 0)) {
        flushTwoColPage();
      } else if (brk === "COLUMN_BREAK") {
        if (activeCol === "left" && left.length > 0) {
          activeCol = "right";
        } else if (activeCol === "right" && right.length > 0) {
          flushTwoColPage();
        }
      }

      const colBudget = getColBudget(isFirstPage);

      if (activeCol === "left") {
        const gapNeeded = getGapBefore(left, i);
        if (leftUsed + gapNeeded + h <= colBudget || left.length === 0) {
          left.push(i);
          leftRaw += h;
          leftUsed += gapNeeded + h;
        } else {
          activeCol = "right";
          right.push(i);
          rightRaw += h;
          rightUsed += h;
        }
      } else {
        const gapNeeded = getGapBefore(right, i);
        if (rightUsed + gapNeeded + h <= colBudget || right.length === 0) {
          right.push(i);
          rightRaw += h;
          rightUsed += gapNeeded + h;
        } else {
          flushTwoColPage();
          left.push(i);
          leftRaw += h;
          leftUsed += h;
        }
      }
    }

    if (left.length > 0 || right.length > 0 || result.length === 0) {
      flushTwoColPage();
    }

    return result;
  }, [segments, metrics, baseGapMm, useTwoColumns]);

  useEffect(() => {
    onPageCountChange?.(pages.length);
  }, [pages.length, onPageCountChange]);

  const totalPages = pages.length;
  const mmToPx = metrics?.mmToPx ?? 3.78;
  const baseGapPx = baseGapMm * mmToPx;
  const sameGapPx = SAME_QUESTION_GAP_MM * mmToPx;
  const budgetPx = metrics?.budgetPx ?? 0;
  const headerPx = metrics?.headerPx ?? 0;

  const renderColumn = (
    indices: number[],
    rawPx: number,
    pageBudget: number,
    isLastBlock: boolean,
    isNarrow: boolean,
    keyPrefix: string
  ) => {
    const extraInterPx = computeExtraInterQuestionGapPx(
      indices,
      segments,
      rawPx,
      pageBudget,
      baseGapPx,
      sameGapPx,
      mmToPx,
      enableVerticalJustify,
      isLastBlock
    );

    return (
      <div className="a4-page-items flex flex-col flex-1 min-h-0 min-w-0">
        {indices.map((segIdx, pos) => {
          const seg = segments[segIdx];
          if (!seg) return null;
          const prevSeg = pos > 0 ? segments[indices[pos - 1]] : null;
          const marginTopPx = !prevSeg
            ? 0
            : prevSeg.questionKey === seg.questionKey
              ? sameGapPx
              : baseGapPx + extraInterPx;

          return (
            <div
              key={`${keyPrefix}-${seg.key}`}
              style={{
                marginTop: marginTopPx > 0 ? `${marginTopPx}px` : undefined,
              }}
            >
              <QuestionRenderer
                question={seg.question}
                questionNumber={seg.questionNumber}
                reserveNumberGutter={seg.reserveNumberGutter}
                optionOrder={seg.optionOrder}
                autoOptionColumns={autoOptionColumns}
                isNarrowColumn={isNarrow}
              />
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <>
      {/* Hidden offscreen measuring stage with exact print typography & widths */}
      <div
        aria-hidden="true"
        className={`exam-paper-surface ${fontClass} ${justifyTextClass}`}
        style={{
          position: "fixed",
          left: "-12000px",
          top: 0,
          visibility: "hidden",
          pointerEvents: "none",
          zIndex: -1,
          fontSize: `${layoutConfig.fontSizePt}pt`,
        }}
      >
        <div
          ref={rulerRef}
          style={{ height: `${BODY_HEIGHT_MM}mm`, width: "1px" }}
        />
        <div
          ref={headerMeasureRef}
          style={{ width: `${SINGLE_COL_WIDTH_MM}mm` }}
        >
          <PaperHeaderBlock header={headerConfig} title={title} />
        </div>
        <div
          ref={itemsMeasureRef}
          style={{
            width: `${useTwoColumns ? TWO_COL_WIDTH_MM : SINGLE_COL_WIDTH_MM}mm`,
          }}
        >
          {segments.map((seg, idx) => (
            <div key={`m-${seg.key}`} data-seg-idx={idx}>
              <QuestionRenderer
                question={seg.question}
                questionNumber={seg.questionNumber}
                reserveNumberGutter={seg.reserveNumberGutter}
                optionOrder={seg.optionOrder}
                autoOptionColumns={autoOptionColumns}
                isNarrowColumn={useTwoColumns}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Visible Discrete A4 Portrait Sheets (1:1 screen preview & direct PDF pages) */}
      <div
        className={`a4-pages-stack ${fontClass} ${justifyTextClass}`}
        style={{ fontSize: `${layoutConfig.fontSizePt}pt` }}
      >
        {pages.map((page, pageIdx) => {
          const isLastPage = pageIdx === totalPages - 1;
          const pageBudget =
            budgetPx > 0
              ? Math.max(80, budgetPx - (page.isFirstPage ? headerPx : 0))
              : 0;

          return (
            <section
              key={`a4-page-${pageIdx}`}
              data-pdf-page="true"
              data-page-number={pageIdx + 1}
              className={`exam-paper-surface a4-page-sheet ${fontClass} ${justifyTextClass}`}
              style={{ fontSize: `${layoutConfig.fontSizePt}pt` }}
            >
              <div className="a4-paper-frame">
                <div className="a4-paper-topbar">
                  <span>{headerConfig.paperNumber || title || "Paper"}</span>
                  <span>
                    {headerConfig.batch
                      ? `${headerConfig.batch} A/L`
                      : "Paper Class"}
                  </span>
                </div>

                <div className="a4-paper-body">
                  {page.isFirstPage && (
                    <PaperHeaderBlock header={headerConfig} title={title} />
                  )}

                  {items.length === 0 ? (
                    <div className="py-16 text-center text-sm text-slate-400">
                      Add questions from the Question Pool to preview your A4
                      paper here.
                    </div>
                  ) : page.kind === "single" ? (
                    renderColumn(
                      page.indices,
                      page.rawItemsPx,
                      pageBudget,
                      isLastPage,
                      false,
                      `p${pageIdx}-s`
                    )
                  ) : (
                    <div className="a4-two-col-grid">
                      {renderColumn(
                        page.left,
                        page.leftRawPx,
                        pageBudget,
                        isLastPage && page.right.length === 0,
                        true,
                        `p${pageIdx}-l`
                      )}
                      {renderColumn(
                        page.right,
                        page.rightRawPx,
                        pageBudget,
                        isLastPage,
                        true,
                        `p${pageIdx}-r`
                      )}
                    </div>
                  )}
                </div>

                <div className="a4-paper-footer">
                  <span className="tabular-nums">
                    Page {pageIdx + 1} of {totalPages}
                  </span>
                  <span>
                    {[headerConfig.teacherName, headerConfig.instituteName]
                      .filter(Boolean)
                      .join(" | ")}
                  </span>
                  <span>{headerConfig.date || headerConfig.batch}</span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
});
