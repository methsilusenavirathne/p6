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
  type DiagramConfig,
  type PaperDTO,
  type PaperQuestionDTO,
} from "@/lib/types";
import { MathText } from "./MathText";
import { formatMarkingExplanation } from "@/lib/formatMarking";

interface AnswerKeyDocumentProps {
  paper: PaperDTO;
}

interface MarkingEntry {
  questionNumber: number;
  pq: PaperQuestionDTO;
  effectiveAnswer: string;
}

interface MarkingPage {
  isFirstPage: boolean;
  left: number[];
  right: number[];
}

const MARKING_BODY_HEIGHT_MM = 258; // 297 - 13 outer - 6 pageNum - 6 footer - 8 body pad - 6 safety
const MARKING_COL_WIDTH_MM = 87; // (190 frame - 9 pad - 6 gutter) / 2
const MARKING_GAP_MM = 4.2;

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

function ExplanationDiagramBlock({ diagram }: { diagram: DiagramConfig }) {
  if (!diagram.url) return null;
  const filterParts: string[] = [];
  if (diagram.brightness !== 100) {
    filterParts.push(`brightness(${diagram.brightness}%)`);
  }
  if (diagram.contrast !== 100) {
    filterParts.push(`contrast(${diagram.contrast}%)`);
  }

  const justify =
    diagram.alignment === "left"
      ? "flex-start"
      : diagram.alignment === "right"
        ? "flex-end"
        : "center";

  return (
    <div
      style={{
        display: "flex",
        justifyContent: justify,
        marginTop: `${diagram.marginTopMm}mm`,
        marginBottom: `${diagram.marginBottomMm}mm`,
        marginLeft: `${diagram.marginLeftMm}mm`,
        marginRight: `${diagram.marginRightMm}mm`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={diagram.url}
        alt={diagram.placeholderKey || "Explanation diagram"}
        style={{
          width: `${Math.min(diagram.widthMm, 80)}mm`,
          maxWidth: "100%",
          height: "auto",
          display: "block",
          mixBlendMode: diagram.multiplyBlend ? "multiply" : "normal",
          filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
        }}
      />
    </div>
  );
}

function MarkingItemBlock({ entry }: { entry: MarkingEntry }) {
  const { questionNumber, pq, effectiveAnswer } = entry;
  const q = pq.question;
  const hasExplanation = Boolean(q.explanation?.trim());
  const isMcq = q.type === "MCQ";

  const explanationDiagrams = useMemo(
    () => (q.diagrams || []).filter((d) => d.target === "EXPLANATION"),
    [q.diagrams]
  );

  const inlineMap = useMemo(() => {
    const map = new Map<string, DiagramConfig>();
    for (const d of explanationDiagrams) {
      if (d.placement === "INLINE_PLACEHOLDER" && d.placeholderKey) {
        map.set(d.placeholderKey.trim(), d);
      }
    }
    return map;
  }, [explanationDiagrams]);

  const blockDiagrams = useMemo(
    () =>
      explanationDiagrams.filter(
        (d) => !(d.placement === "INLINE_PLACEHOLDER" && d.placeholderKey)
      ),
    [explanationDiagrams]
  );

  const renderPlaceholder = (key: string) => {
    const diag = inlineMap.get(key);
    if (!diag) return null;
    return (
      <span className="block w-full">
        <ExplanationDiagramBlock diagram={diag} />
      </span>
    );
  };

  const formattedExplanation = useMemo(
    () => (hasExplanation ? formatMarkingExplanation(q.explanation || "") : ""),
    [hasExplanation, q.explanation]
  );

  const formattedAnswerKey = useMemo(
    () => (!isMcq ? formatMarkingExplanation(q.answerKey) : ""),
    [isMcq, q.answerKey]
  );

  return (
    <div className="text-black leading-snug text-left">
      <div className="flex items-start gap-[1.6mm]">
        <span className="shrink-0 font-bold tabular-nums min-w-[5.5mm]">
          {String(questionNumber).padStart(2, "0")}.
        </span>
        <div className="min-w-0 flex-1 space-y-[1.2mm]">
          {isMcq ? (
            <>
              {hasExplanation && (
                <div>
                  <MathText
                    text={formattedExplanation}
                    renderPlaceholder={
                      inlineMap.size > 0 ? renderPlaceholder : undefined
                    }
                  />
                </div>
              )}

              {blockDiagrams.length > 0 && (
                <div className="space-y-[1.2mm]">
                  {blockDiagrams.map((d) => (
                    <ExplanationDiagramBlock key={d.id} diagram={d} />
                  ))}
                </div>
              )}

              <div className="font-bold pt-[0.8mm]">
                පිළිතුර - {effectiveAnswer}
              </div>
            </>
          ) : (
            <>
              {hasExplanation ? (
                <>
                  <div>
                    <MathText
                      text={formattedExplanation}
                      renderPlaceholder={
                        inlineMap.size > 0 ? renderPlaceholder : undefined
                      }
                    />
                  </div>
                  {blockDiagrams.length > 0 && (
                    <div className="space-y-[1.2mm]">
                      {blockDiagrams.map((d) => (
                        <ExplanationDiagramBlock key={d.id} diagram={d} />
                      ))}
                    </div>
                  )}
                  <div className="pt-[1mm] border-t border-black/20">
                    <div className="font-bold text-[0.94em] mb-[0.5mm]">
                      පිළිතුර:
                    </div>
                    <div className="font-semibold">
                      <MathText
                        text={formattedAnswerKey}
                        renderPlaceholder={
                          inlineMap.size > 0 ? renderPlaceholder : undefined
                        }
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <MathText
                      text={formattedAnswerKey}
                      renderPlaceholder={
                        inlineMap.size > 0 ? renderPlaceholder : undefined
                      }
                    />
                  </div>
                  {blockDiagrams.length > 0 && (
                    <div className="space-y-[1.2mm]">
                      {blockDiagrams.map((d) => (
                        <ExplanationDiagramBlock key={d.id} diagram={d} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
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

  const entries: MarkingEntry[] = useMemo(
    () =>
      paper.questions.map((pq, idx) => ({
        questionNumber: idx + 1,
        pq,
        effectiveAnswer: resolveEffectiveAnswerKey(
          pq.question.type,
          pq.question.answerKey,
          pq.optionOrder
        ),
      })),
    [paper.questions]
  );

  const rulerRef = useRef<HTMLDivElement>(null);
  const headerMeasureRef = useRef<HTMLDivElement>(null);
  const itemsMeasureRef = useRef<HTMLDivElement>(null);

  const [metrics, setMetrics] = useState<{
    budgetPx: number;
    mmToPx: number;
    headerPx: number;
    itemHeights: number[];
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

    const nodes = itemsEl.querySelectorAll<HTMLElement>("[data-mk-idx]");
    const itemHeights: number[] = [];
    nodes.forEach((node) => {
      const idx = Number(node.dataset.mkIdx);
      itemHeights[idx] = node.getBoundingClientRect().height;
    });

    setMetrics((prev) => {
      if (
        prev &&
        Math.abs(prev.budgetPx - budgetPx) < 0.5 &&
        Math.abs(prev.headerPx - headerPx) < 0.5 &&
        prev.itemHeights.length === itemHeights.length &&
        prev.itemHeights.every((h, i) => Math.abs(h - (itemHeights[i] ?? 0)) < 0.5)
      ) {
        return prev;
      }
      return { budgetPx, mmToPx, headerPx, itemHeights };
    });
  }, []);

  useLayoutEffect(() => {
    measureAll();
  }, [measureAll, entries, paper.headerConfig, fontClass, fontSizePt]);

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
    if (entries.length === 0) {
      return [{ isFirstPage: true, left: [], right: [] }];
    }

    if (!metrics || metrics.itemHeights.length !== entries.length) {
      return [
        {
          isFirstPage: true,
          left: entries.map((_, i) => i),
          right: [],
        },
      ];
    }

    const { budgetPx, mmToPx, headerPx, itemHeights } = metrics;
    const gapPx = MARKING_GAP_MM * mmToPx;

    const result: MarkingPage[] = [];
    let left: number[] = [];
    let right: number[] = [];
    let leftUsed = 0;
    let rightUsed = 0;
    let isFirstPage = true;
    let activeCol: "left" | "right" = "left";

    const getColBudget = (first: boolean) =>
      Math.max(80, budgetPx - (first ? headerPx : 0));

    const flushPage = () => {
      result.push({ isFirstPage, left, right });
      left = [];
      right = [];
      leftUsed = 0;
      rightUsed = 0;
      isFirstPage = false;
      activeCol = "left";
    };

    for (let i = 0; i < entries.length; i++) {
      const h = itemHeights[i] ?? 0;
      const colBudget = getColBudget(isFirstPage);

      if (activeCol === "left") {
        const gapNeeded = left.length > 0 ? gapPx : 0;
        if (leftUsed + gapNeeded + h <= colBudget || left.length === 0) {
          left.push(i);
          leftUsed += gapNeeded + h;
        } else {
          activeCol = "right";
          right.push(i);
          rightUsed += h;
        }
      } else {
        const gapNeeded = right.length > 0 ? gapPx : 0;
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
  }, [entries, metrics]);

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
          {entries.map((entry, idx) => (
            <div key={`mk-m-${entry.pq.id}-${idx}`} data-mk-idx={idx}>
              <MarkingItemBlock entry={entry} />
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

              {entries.length === 0 ? (
                <div className="py-16 text-center text-sm text-slate-400">
                  No questions in this paper yet.
                </div>
              ) : (
                <div className="a4-marking-body">
                  <div
                    className="flex flex-col min-w-0"
                    style={{ rowGap: `${MARKING_GAP_MM}mm` }}
                  >
                    {page.left.map((idx) => {
                      const entry = entries[idx];
                      if (!entry) return null;
                      return (
                        <MarkingItemBlock
                          key={`mk-l-${entry.pq.id}-${idx}`}
                          entry={entry}
                        />
                      );
                    })}
                  </div>

                  <div
                    className="flex flex-col min-w-0"
                    style={{ rowGap: `${MARKING_GAP_MM}mm` }}
                  >
                    {page.right.map((idx) => {
                      const entry = entries[idx];
                      if (!entry) return null;
                      return (
                        <MarkingItemBlock
                          key={`mk-r-${entry.pq.id}-${idx}`}
                          entry={entry}
                        />
                      );
                    })}
                  </div>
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
