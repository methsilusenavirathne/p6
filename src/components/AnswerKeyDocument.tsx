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
import {
  resolveEffectiveAnswerKey,
  type PaperDTO,
} from "@/lib/types";
import {
  AnswerKeySegmentView,
  buildAnswerKeySegments,
  type AnswerKeySegment,
} from "./AnswerKeyItemRenderer";

interface AnswerKeyDocumentProps {
  paper: PaperDTO;
}

interface MarkingPage {
  isFirstPage: boolean;
  left: number[];
  right: number[];
}

const MARKING_BODY_HEIGHT_MM = 258; // 297 - 13 outer - 6 pageNum - 6 footer - 8 body pad - 6 safety
const MARKING_COL_WIDTH_MM = 87; // (190 frame - 9 pad - 6 gutter) / 2
const SAME_QUESTION_GAP_MM = 1.2;
const NEW_QUESTION_GAP_MM = 4.2;

function MarkingHeader({ paper }: { paper: PaperDTO }) {
  const { headerConfig, paperType } = paper;
  const headingSinhala =
    paperType === "MCQ"
      ? "බහුවරණ උත්තර පත්‍රය"
      : "පිළිතුරු පත්‍රය සහ විවරණය";
  const headingEnglish =
    paperType === "MCQ" ? "MCQ Answer Sheet" : "Marking Scheme";

  return (
    <div className="text-black shrink-0">
      <div className="px-[4mm] pt-[2.5mm] pb-[2mm] text-center space-y-[1mm]">
        {(headerConfig.teacherName || headerConfig.instituteName) && (
          <div className="flex items-baseline justify-between text-[0.84em] font-semibold border-b border-black/30 pb-[1mm]">
            <span>{headerConfig.teacherName || headerConfig.instituteName}</span>
            <span>
              {headerConfig.batch ? `${headerConfig.batch} A/L` : ""}
            </span>
          </div>
        )}

        <div className="pt-[0.5mm]">
          {headerConfig.instituteName && (
            <div className="text-[1.15em] font-bold leading-tight">
              {headerConfig.instituteName}
            </div>
          )}
          <div className="text-[0.98em] font-semibold leading-tight mt-[0.5mm]">
            {headerConfig.subtitle || paper.title}
          </div>
        </div>

        <div className="pt-[1mm]">
          <div className="a4-marking-pill">
            <div className="text-[1.08em]">{headingSinhala}</div>
            <div className="text-[0.9em] italic font-semibold">
              {headingEnglish}
            </div>
          </div>
        </div>
      </div>

      <div className="a4-marking-bar">
        <span>{headerConfig.paperNumber || paper.title}</span>
        <span>MARKING SCHEME</span>
        <span>{headerConfig.date || headerConfig.batch}</span>
      </div>
    </div>
  );
}

export const AnswerKeyDocument = memo(function AnswerKeyDocument({
  paper,
}: AnswerKeyDocumentProps) {
  const fontClass =
    paper.layoutConfig.fontFamily === "noto"
      ? "paper-font-noto"
      : "paper-font-abhaya";

  const fontSizePt = Math.min(paper.layoutConfig.fontSizePt, 10);

  // Flatten all questions into atomic, flowable segments so long explanations
  // break cleanly at the closest paragraph/equation/diagram before the bottom margin
  // and continue seamlessly in the next column or page.
  const segments: AnswerKeySegment[] = useMemo(() => {
    const out: AnswerKeySegment[] = [];
    paper.questions.forEach((pq, idx) => {
      const effectiveAnswer = resolveEffectiveAnswerKey(
        pq.question.type,
        pq.question.answerKey,
        pq.optionOrder
      );
      const qSegments = buildAnswerKeySegments({
        id: `${pq.id}-${idx}`,
        questionNumber: idx + 1,
        type: pq.question.type,
        answerKey: effectiveAnswer,
        explanation: pq.question.explanation,
        diagrams: pq.question.diagrams,
      });
      out.push(...qSegments);
    });
    return out;
  }, [paper.questions]);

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

    const mmToPx = budgetPx / MARKING_BODY_HEIGHT_MM;
    const headerPx = headerEl.getBoundingClientRect().height;

    const nodes = itemsEl.querySelectorAll<HTMLElement>("[data-seg-idx]");
    const segHeights: number[] = [];
    nodes.forEach((node) => {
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
  }, [measureAll, segments, paper.headerConfig, fontClass, fontSizePt]);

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

  const pages: MarkingPage[] = useMemo(() => {
    if (segments.length === 0) {
      return [{ isFirstPage: true, left: [], right: [] }];
    }

    if (!metrics || metrics.segHeights.length !== segments.length) {
      return [
        {
          isFirstPage: true,
          left: segments.map((_, i) => i),
          right: [],
        },
      ];
    }

    const { budgetPx, mmToPx, headerPx, segHeights } = metrics;
    const sameGapPx = SAME_QUESTION_GAP_MM * mmToPx;
    const newQGapPx = NEW_QUESTION_GAP_MM * mmToPx;

    const result: MarkingPage[] = [];
    let left: number[] = [];
    let right: number[] = [];
    let leftUsed = 0;
    let rightUsed = 0;
    let isFirstPage = true;
    let activeCol: "left" | "right" = "left";

    const getColBudget = (first: boolean) =>
      Math.max(80, budgetPx - (first ? headerPx : 0));

    const getGapBefore = (colIndices: number[], nextIdx: number) => {
      if (colIndices.length === 0) return 0;
      const prevSeg = segments[colIndices[colIndices.length - 1]];
      const nextSeg = segments[nextIdx];
      return prevSeg.questionKey === nextSeg.questionKey
        ? sameGapPx
        : newQGapPx;
    };

    const flushPage = () => {
      result.push({ isFirstPage, left, right });
      left = [];
      right = [];
      leftUsed = 0;
      rightUsed = 0;
      isFirstPage = false;
      activeCol = "left";
    };

    for (let i = 0; i < segments.length; i++) {
      const h = segHeights[i] ?? 0;
      const colBudget = getColBudget(isFirstPage);

      if (activeCol === "left") {
        const gapNeeded = getGapBefore(left, i);
        if (leftUsed + gapNeeded + h <= colBudget || left.length === 0) {
          left.push(i);
          leftUsed += gapNeeded + h;
        } else {
          activeCol = "right";
          right.push(i);
          rightUsed += h;
        }
      } else {
        const gapNeeded = getGapBefore(right, i);
        if (rightUsed + gapNeeded + h <= colBudget || right.length === 0) {
          right.push(i);
          rightUsed += gapNeeded + h;
        } else {
          flushPage();
          left.push(i);
          leftUsed += h;
        }
      }
    }

    if (left.length > 0 || right.length > 0 || result.length === 0) {
      flushPage();
    }

    return result;
  }, [segments, metrics]);

  const renderColumnSegments = (indices: number[], colPrefix: string) => (
    <div className="flex flex-col min-w-0">
      {indices.map((segIdx, pos) => {
        const seg = segments[segIdx];
        if (!seg) return null;
        const prevSeg = pos > 0 ? segments[indices[pos - 1]] : null;
        const marginTopMm = !prevSeg
          ? 0
          : prevSeg.questionKey === seg.questionKey
            ? SAME_QUESTION_GAP_MM
            : NEW_QUESTION_GAP_MM;
        return (
          <div
            key={`${colPrefix}-${seg.key}`}
            style={{ marginTop: marginTopMm > 0 ? `${marginTopMm}mm` : undefined }}
          >
            <AnswerKeySegmentView segment={seg} />
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Hidden offscreen measuring stage */}
      <div
        aria-hidden="true"
        className={`exam-paper-surface a4-marking-sheet ${fontClass}`}
        style={{
          position: "fixed",
          left: "-12000px",
          top: 0,
          visibility: "hidden",
          pointerEvents: "none",
          zIndex: -1,
          width: "auto",
          height: "auto",
          padding: 0,
          boxShadow: "none",
          fontSize: `${fontSizePt}pt`,
        }}
      >
        <div
          ref={rulerRef}
          style={{ height: `${MARKING_BODY_HEIGHT_MM}mm`, width: "1px" }}
        />
        <div ref={headerMeasureRef} style={{ width: "189mm" }}>
          <MarkingHeader paper={paper} />
        </div>
        <div ref={itemsMeasureRef} style={{ width: `${MARKING_COL_WIDTH_MM}mm` }}>
          {segments.map((seg, idx) => (
            <div key={`mk-m-${seg.key}`} data-seg-idx={idx}>
              <AnswerKeySegmentView segment={seg} />
            </div>
          ))}
        </div>
      </div>

      {/* Discrete A4 Portrait Marking Scheme Pages */}
      <div
        className={`a4-pages-stack ${fontClass}`}
        style={{ fontSize: `${fontSizePt}pt` }}
      >
        {pages.map((page, pageIdx) => (
          <section
            key={`marking-page-${pageIdx}`}
            data-pdf-page="true"
            data-page-number={pageIdx + 1}
            className={`exam-paper-surface a4-marking-sheet ${fontClass}`}
            style={{ fontSize: `${fontSizePt}pt` }}
          >
            <div className="a4-marking-page-num tabular-nums">
              {pageIdx + 1}
            </div>

            <div className="a4-marking-frame">
              {page.isFirstPage && <MarkingHeader paper={paper} />}

              {segments.length === 0 ? (
                <div className="py-16 text-center text-sm text-slate-400">
                  No questions in this paper yet.
                </div>
              ) : (
                <div className="a4-marking-body">
                  {renderColumnSegments(page.left, `p${pageIdx}-l`)}
                  {renderColumnSegments(page.right, `p${pageIdx}-r`)}
                </div>
              )}
            </div>

            <div className="a4-marking-footer">
              <span>
                {paper.headerConfig.teacherName ||
                  paper.headerConfig.instituteName}
              </span>
            </div>
          </section>
        ))}
      </div>
    </>
  );
});
