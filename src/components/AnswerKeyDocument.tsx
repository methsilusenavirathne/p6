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
import { MathText } from "./MathText";

interface AnswerKeyDocumentProps {
  paper: PaperDTO;
  showCoverPage?: boolean;
  hiddenExplanationIds?: string[];
}

interface MarkingPage {
  isFirstExplanationPage: boolean;
  left: number[];
  right: number[];
}

interface AnswerSummaryRow {
  questionNumber: number;
  type: PaperDTO["questions"][number]["question"]["type"];
  effectiveAnswer: string;
}

const MARKING_BODY_HEIGHT_MM = 258; // 297 - 13 outer - 6 pageNum - 6 footer - 8 body pad - 6 safety
const MARKING_COL_WIDTH_MM = 87; // (190 frame - 9 pad - 6 gutter) / 2
const SAME_QUESTION_GAP_MM = 1.2;
const NEW_QUESTION_GAP_MM = 4.2;

function CoverAnswerTablePage({
  paper,
  rows,
  fontClass,
  fontSizePt,
}: {
  paper: PaperDTO;
  rows: AnswerSummaryRow[];
  fontClass: string;
  fontSizePt: number;
}) {
  const { headerConfig, paperType } = paper;
  const isAllMcq = rows.length > 0 && rows.every((r) => r.type === "MCQ");

  const headingSinhala =
    paperType === "MCQ"
      ? "බහුවරණ උත්තර පත්‍රය"
      : "පිළිතුරු පත්‍රය සහ විවරණය";
  const headingEnglish =
    paperType === "MCQ" ? "MCQ Answer Key" : "Marking Scheme";

  // Pick balanced column groups for the front-page summary table:
  // MCQs scale cleanly up to 50 questions (5 groups of 10); essays use 1 wide table.
  const groupCount = !isAllMcq
    ? 1
    : rows.length <= 10
      ? 1
      : rows.length <= 20
        ? 2
        : rows.length <= 30
          ? 3
          : rows.length <= 40
            ? 4
            : 5;

  const rowsPerGroup = Math.max(1, Math.ceil(rows.length / groupCount));
  const groups: AnswerSummaryRow[][] = [];
  for (let g = 0; g < groupCount; g++) {
    const slice = rows.slice(g * rowsPerGroup, (g + 1) * rowsPerGroup);
    if (slice.length > 0) groups.push(slice);
  }

  return (
    <section
      data-pdf-page="true"
      data-page-number={1}
      className={`exam-paper-surface a4-marking-sheet ${fontClass}`}
      style={{ fontSize: `${fontSizePt}pt` }}
    >
      <div className="a4-marking-page-num tabular-nums">1</div>

      <div className="a4-marking-frame">
        {/* Front Page Header */}
        <div className="text-black shrink-0">
          <div className="px-[6mm] pt-[6mm] pb-[4mm] text-center space-y-[2mm]">
            {(headerConfig.teacherName || headerConfig.batch) && (
              <div className="flex items-baseline justify-between text-[0.92em] font-semibold border-b border-black/30 pb-[1.5mm]">
                <span>
                  {headerConfig.teacherName || headerConfig.instituteName}
                </span>
                <span className="tabular-nums">
                  {headerConfig.batch ? `${headerConfig.batch} A/L` : ""}
                </span>
              </div>
            )}

            <div className="pt-[2mm] space-y-[1.2mm]">
              {headerConfig.instituteName && (
                <div className="text-[1.45em] font-bold leading-tight">
                  {headerConfig.instituteName}
                </div>
              )}
              <div className="text-[1.2em] font-bold leading-tight">
                {paper.title || headerConfig.subtitle}
              </div>
              {headerConfig.subtitle &&
                headerConfig.subtitle !== paper.title && (
                  <div className="text-[1.02em] font-semibold text-black/80 leading-tight">
                    {headerConfig.subtitle}
                  </div>
                )}
            </div>

            <div className="pt-[2mm]">
              <div className="a4-marking-pill px-[8mm] py-[2mm]">
                <div className="text-[1.15em]">{headingSinhala}</div>
                <div className="text-[0.92em] italic font-semibold">
                  {headingEnglish}
                </div>
              </div>
            </div>
          </div>

          <div className="a4-marking-bar">
            <span>{headerConfig.paperNumber || paper.title}</span>
            <span>
              {headerConfig.batch
                ? `${headerConfig.batch} A/L`
                : "ANSWER KEY"}
            </span>
            <span>
              {headerConfig.date || `${rows.length} Questions`}
            </span>
          </div>
        </div>

        {/* Front Page Quick Answer Table */}
        <div className="flex-1 px-[6mm] py-[5mm] flex flex-col justify-between min-h-0">
          <div className="space-y-[3mm]">
            <div className="text-center font-bold text-[1.05em] tracking-wide border-b border-black/25 pb-[1.5mm]">
              පිළිතුරු වගුව | Quick Answer Summary
            </div>

            {rows.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-400">
                No questions in this paper yet.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))`,
                  gap: groups.length >= 4 ? "2.5mm" : "4mm",
                  alignItems: "start",
                  maxWidth: groups.length === 1 && isAllMcq ? "95mm" : "100%",
                  margin: groups.length === 1 && isAllMcq ? "0 auto" : undefined,
                  width: "100%",
                }}
              >
                {groups.map((group, gIdx) => (
                  <table
                    key={`ans-grp-${gIdx}`}
                    className="w-full border-collapse text-black"
                    style={{
                      fontSize:
                        groups.length >= 5 ? "0.9em" : "0.98em",
                    }}
                  >
                    <thead>
                      <tr className="bg-black/10">
                        <th
                          className="border border-black px-[2mm] py-[1.4mm] text-center font-bold"
                          style={{ width: isAllMcq ? "45%" : "18%" }}
                        >
                          අංකය
                        </th>
                        <th className="border border-black px-[2mm] py-[1.4mm] text-center font-bold">
                          පිළිතුර
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.map((row) => (
                        <tr key={`ans-row-${row.questionNumber}`}>
                          <td className="border border-black px-[2mm] py-[1.4mm] text-center font-bold tabular-nums">
                            {String(row.questionNumber).padStart(2, "0")}
                          </td>
                          <td
                            className={`border border-black px-[2.5mm] py-[1.4mm] ${
                              row.type === "MCQ"
                                ? "text-center font-bold tabular-nums"
                                : "text-left"
                            }`}
                          >
                            {row.type === "MCQ" ? (
                              `(${row.effectiveAnswer})`
                            ) : row.effectiveAnswer.includes("$$") ||
                              row.effectiveAnswer.length > 110 ? (
                              <span className="text-black/75 italic">
                                ලකුණු දීමේ පටිපාටිය (2 වන පිටුවේ සිට)
                              </span>
                            ) : (
                              <span className="line-clamp-2">
                                <MathText text={row.effectiveAnswer} inline />
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
              </div>
            )}
          </div>

          <div className="pt-[3mm] border-t border-black/25 flex items-center justify-between text-[0.88em] text-black/80">
            <span>
              මුළු ප්‍රශ්න ගණන: <strong>{rows.length}</strong>
            </span>
            <span>විස්තරාත්මක විවරණය 2 වන පිටුවේ සිට (Explanations from Page 2)</span>
          </div>
        </div>
      </div>

      <div className="a4-marking-footer">
        <span>
          {[headerConfig.teacherName, headerConfig.instituteName]
            .filter(Boolean)
            .join(" | ")}
        </span>
      </div>
    </section>
  );
}

function FullMarkingHeader({ paper }: { paper: PaperDTO }) {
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
            <span className="tabular-nums">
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
            {paper.title || headerConfig.subtitle}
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

function ExplanationTopBar({ paper }: { paper: PaperDTO }) {
  const { headerConfig } = paper;
  return (
    <div className="a4-marking-bar shrink-0">
      <span>{headerConfig.paperNumber || paper.title}</span>
      <span>විස්තරාත්මක විවරණය (DETAILED EXPLANATIONS)</span>
      <span>{headerConfig.batch ? `${headerConfig.batch} A/L` : headerConfig.date}</span>
    </div>
  );
}

export const AnswerKeyDocument = memo(function AnswerKeyDocument({
  paper,
  showCoverPage,
  hiddenExplanationIds,
}: AnswerKeyDocumentProps) {
  const fontClass =
    paper.layoutConfig.fontFamily === "noto"
      ? "paper-font-noto"
      : "paper-font-abhaya";

  const fontSizePt = Math.min(paper.layoutConfig.fontSizePt, 10);

  const includeCover =
    showCoverPage !== undefined
      ? showCoverPage
      : paper.layoutConfig.answerKeyShowCover !== undefined
        ? paper.layoutConfig.answerKeyShowCover
        : paper.paperType !== "ESSAY_COMBINED";

  const hiddenSet = useMemo(
    () =>
      new Set(
        hiddenExplanationIds ?? paper.layoutConfig.answerKeyHiddenIds ?? []
      ),
    [hiddenExplanationIds, paper.layoutConfig.answerKeyHiddenIds]
  );

  const summaryRows: AnswerSummaryRow[] = useMemo(
    () =>
      paper.questions.map((pq, idx) => ({
        questionNumber: idx + 1,
        type: pq.question.type,
        effectiveAnswer: resolveEffectiveAnswerKey(
          pq.question.type,
          pq.question.answerKey,
          pq.optionOrder
        ),
      })),
    [paper.questions]
  );

  // Flatten included questions into atomic, flowable segments while keeping
  // each question's real paper number (e.g. 01., 04., 09.) when others are skipped.
  const segments: AnswerKeySegment[] = useMemo(() => {
    const out: AnswerKeySegment[] = [];
    paper.questions.forEach((pq, idx) => {
      if (hiddenSet.has(pq.questionId)) return;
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
  }, [paper.questions, hiddenSet]);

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
  }, [
    measureAll,
    segments,
    paper.headerConfig,
    fontClass,
    fontSizePt,
    includeCover,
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

  const explanationPages: MarkingPage[] = useMemo(() => {
    if (segments.length === 0) {
      return [];
    }

    if (!metrics || metrics.segHeights.length !== segments.length) {
      return [
        {
          isFirstExplanationPage: true,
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
    let isFirstExplanationPage = true;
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
      result.push({ isFirstExplanationPage, left, right });
      left = [];
      right = [];
      leftUsed = 0;
      rightUsed = 0;
      isFirstExplanationPage = false;
      activeCol = "left";
    };

    for (let i = 0; i < segments.length; i++) {
      const h = segHeights[i] ?? 0;
      const colBudget = getColBudget(isFirstExplanationPage);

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

    if (left.length > 0 || right.length > 0) {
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
            style={{
              marginTop: marginTopMm > 0 ? `${marginTopMm}mm` : undefined,
            }}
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
          {includeCover ? (
            <ExplanationTopBar paper={paper} />
          ) : (
            <FullMarkingHeader paper={paper} />
          )}
        </div>
        <div
          ref={itemsMeasureRef}
          style={{ width: `${MARKING_COL_WIDTH_MM}mm` }}
        >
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
        {/* Optional Page 1: Cover Page + Question Number / Answer Summary Table */}
        {includeCover && (
          <CoverAnswerTablePage
            paper={paper}
            rows={summaryRows}
            fontClass={fontClass}
            fontSizePt={fontSizePt}
          />
        )}

        {/* Detailed 2-Column Explanations (Page 2+ when cover is shown, Page 1+ when skipped) */}
        {explanationPages.map((page, pageIdx) => {
          const pageNumber = includeCover ? pageIdx + 2 : pageIdx + 1;
          return (
            <section
              key={`marking-page-${pageNumber}`}
              data-pdf-page="true"
              data-page-number={pageNumber}
              className={`exam-paper-surface a4-marking-sheet ${fontClass}`}
              style={{ fontSize: `${fontSizePt}pt` }}
            >
              <div className="a4-marking-page-num tabular-nums">
                {pageNumber}
              </div>

              <div className="a4-marking-frame">
                {page.isFirstExplanationPage &&
                  (includeCover ? (
                    <ExplanationTopBar paper={paper} />
                  ) : (
                    <FullMarkingHeader paper={paper} />
                  ))}

                <div className="a4-marking-body">
                  {renderColumnSegments(page.left, `p${pageNumber}-l`)}
                  {renderColumnSegments(page.right, `p${pageNumber}-r`)}
                </div>
              </div>

              <div className="a4-marking-footer">
                <span>
                  {[
                    paper.headerConfig.teacherName,
                    paper.headerConfig.instituteName,
                  ]
                    .filter(Boolean)
                    .join(" | ")}
                </span>
              </div>
            </section>
          );
        })}

        {!includeCover && explanationPages.length === 0 && (
          <section
            data-pdf-page="true"
            data-page-number={1}
            className={`exam-paper-surface a4-marking-sheet ${fontClass}`}
            style={{ fontSize: `${fontSizePt}pt` }}
          >
            <div className="a4-marking-page-num tabular-nums">1</div>
            <div className="a4-marking-frame">
              <FullMarkingHeader paper={paper} />
              <div className="py-16 text-center text-sm text-slate-400">
                No explanations selected. Choose questions above to include them
                in this marking scheme.
              </div>
            </div>
            <div className="a4-marking-footer">
              <span>
                {[
                  paper.headerConfig.teacherName,
                  paper.headerConfig.instituteName,
                ]
                  .filter(Boolean)
                  .join(" | ")}
              </span>
            </div>
          </section>
        )}
      </div>
    </>
  );
});
