"use client";

import React, { memo, useMemo } from "react";
import type { DiagramConfig, QuestionType } from "@/lib/types";
import { MathText } from "./MathText";
import { formatMarkingExplanation } from "@/lib/formatMarking";

export interface AnswerKeyEntryInput {
  id: string;
  questionNumber: number | string;
  type: QuestionType;
  answerKey: string;
  explanation?: string | null;
  diagrams: DiagramConfig[];
}

export interface AnswerKeySegment {
  key: string;
  questionKey: string;
  isFirstOfQuestion: boolean;
  questionNumberLabel?: string;
  kind:
    | "ABOVE_DIAGRAM"
    | "SIDE_BY_SIDE"
    | "TEXT_BLOCK"
    | "BELOW_DIAGRAM"
    | "FINAL_ANSWER";
  text?: string;
  mark?: string; // e.g. "01", "02" rendered bold on the right side of the marking step
  isSubHeading?: boolean; // e.g. "(a) (i)", "(b)"
  diagram?: DiagramConfig;
  sideDiagrams?: DiagramConfig[];
  inlineMap?: Map<string, DiagramConfig>;
  isMcq?: boolean;
  hasExplanation?: boolean;
  answerKey?: string;
  tuckAnswerBeside?: boolean;
}

/**
 * Splits formatted marking-scheme text into atomic flowable blocks (paragraphs,
 * individual step lines, and intact $$...$$ display-math blocks) so long answers
 * can break cleanly at the closest point to the bottom margin and continue in the
 * next column or page.
 */
/**
 * Extracts a trailing Sri Lankan marking-scheme mark tag such as
 * "\quad \text{--- (01)}" inside $$...$$ or "--- (01)" at the end of a prose line,
 * returning the cleaned text plus the mark string (e.g. "01", "02").
 */
export function extractStepMark(block: string): {
  cleaned: string;
  mark?: string;
} {
  const trimmed = block.trim();
  if (!trimmed) return { cleaned: "" };

  // Display math block: $$ ... \quad \text{--- (02)} $$
  if (trimmed.startsWith("$$") && trimmed.endsWith("$$")) {
    const inner = trimmed.slice(2, -2).trim();
    const mathMarkRe =
      /(?:\s*\\(?:quad|qquad|,|;|:|\s))*\s*(?:\\text\s*\{\s*(?:[-–—]{1,3}\s*)?\((\d{1,2})\)\s*\}|(?:[-–—]{2,3}\s*)\((\d{1,2})\))\s*$/;
    const m = inner.match(mathMarkRe);
    if (m) {
      const markNum = m[1] || m[2];
      const strippedInner = inner.slice(0, m.index).trim();
      return {
        cleaned: strippedInner ? `$$${strippedInner}$$` : "",
        mark: markNum,
      };
    }
    return { cleaned: trimmed };
  }

  // Prose line: "... පින්තූරය රැඳී පවතී. --- (01)" or "... [02]"
  const proseMarkRe =
    /(?:\s*[-–—]{2,3}\s*\((\d{1,2})\)|\s*\[(\d{1,2})\s*(?:marks?|ලකුණු)?\])\s*$/i;
  const pm = trimmed.match(proseMarkRe);
  if (pm) {
    const markNum = pm[1] || pm[2];
    return {
      cleaned: trimmed.slice(0, pm.index).trim(),
      mark: markNum,
    };
  }

  return { cleaned: trimmed };
}

function isSubPartHeadingLine(line: string): boolean {
  return /^\([a-f]\)(?:\s*\((?:i{1,3}|iv|v)\))?$|^(\((?:i{1,3}|iv|v)\))$/i.test(
    line.trim()
  );
}
export function splitExplanationBlocks(formatted: string): string[] {
  if (!formatted.trim()) return [];

  // Separate $$...$$ display math blocks from surrounding prose
  const tokens = formatted.split(/(\$\$[\s\S]*?\$\$)/g);
  const blocks: string[] = [];

  for (const token of tokens) {
    const trimmed = token.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("$$") && trimmed.endsWith("$$")) {
      blocks.push(trimmed);
      continue;
    }

    const lines = trimmed
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of lines) {
      blocks.push(line);
    }
  }

  return blocks;
}

/**
 * Breaks a single question's marking scheme into ordered, flowable segments.
 * The first segment carries the question number (e.g. "01."); subsequent segments
 * indent to the exact same left edge so column/page continuations align seamlessly.
 */
export function buildAnswerKeySegments(
  entry: AnswerKeyEntryInput
): AnswerKeySegment[] {
  const isMcq = entry.type === "MCQ";
  const hasExplanation = Boolean(entry.explanation?.trim());
  const numLabel =
    typeof entry.questionNumber === "number"
      ? `${String(entry.questionNumber).padStart(2, "0")}.`
      : String(entry.questionNumber);

  const explanationDiagrams = (entry.diagrams || []).filter(
    (d) => d.target === "EXPLANATION"
  );
  const aboveDiagrams = explanationDiagrams.filter(
    (d) => d.placement === "ABOVE_TEXT"
  );
  const sideDiagrams = explanationDiagrams.filter(
    (d) => d.placement === "SIDE_BY_SIDE"
  );
  const inlineMap = new Map<string, DiagramConfig>();
  for (const d of explanationDiagrams) {
    if (d.placement === "INLINE_PLACEHOLDER" && d.placeholderKey) {
      inlineMap.set(d.placeholderKey.trim(), d);
    }
  }
  const belowDiagrams = explanationDiagrams.filter(
    (d) =>
      d.placement !== "ABOVE_TEXT" &&
      d.placement !== "SIDE_BY_SIDE" &&
      !(d.placement === "INLINE_PLACEHOLDER" && d.placeholderKey)
  );

  const formattedExplanation = hasExplanation
    ? formatMarkingExplanation(entry.explanation || "")
    : "";
  const formattedAnswerKey = !isMcq
    ? formatMarkingExplanation(entry.answerKey)
    : "";

  const segments: AnswerKeySegment[] = [];
  const pushSeg = (
    seg: Omit<
      AnswerKeySegment,
      "key" | "questionKey" | "isFirstOfQuestion" | "questionNumberLabel"
    >
  ) => {
    const isFirst = segments.length === 0;
    segments.push({
      ...seg,
      key: `${entry.id}-seg-${segments.length}`,
      questionKey: entry.id,
      isFirstOfQuestion: isFirst,
      questionNumberLabel: isFirst ? numLabel : undefined,
    });
  };

  // 1. ABOVE_TEXT diagrams (at the very top of the answer key entry)
  for (const diag of aboveDiagrams) {
    pushSeg({ kind: "ABOVE_DIAGRAM", diagram: diag });
  }

  // 2. Explanation / Answer body (either SIDE_BY_SIDE or flowable text/equation blocks)
  const firstSide = sideDiagrams[0];
  const tuckAnswerBeside =
    sideDiagrams.length > 0 && firstSide?.optionsBesideDiagram !== false;

  if (sideDiagrams.length > 0) {
    const bodyText = isMcq
      ? formattedExplanation
      : hasExplanation
        ? formattedExplanation
        : formattedAnswerKey;

    pushSeg({
      kind: "SIDE_BY_SIDE",
      text: bodyText,
      sideDiagrams,
      inlineMap,
      isMcq,
      hasExplanation,
      answerKey: isMcq ? entry.answerKey : formattedAnswerKey,
      tuckAnswerBeside,
    });
  } else {
    const mainText = isMcq
      ? formattedExplanation
      : hasExplanation
        ? formattedExplanation
        : formattedAnswerKey;
    const blocks = splitExplanationBlocks(mainText);
    for (const block of blocks) {
      const { cleaned, mark } = extractStepMark(block);
      if (!cleaned && !mark) continue;
      pushSeg({
        kind: "TEXT_BLOCK",
        text: cleaned,
        mark,
        isSubHeading: !mark && isSubPartHeadingLine(cleaned),
        inlineMap,
      });
    }
  }

  // 3. BELOW_TEXT diagrams
  for (const diag of belowDiagrams) {
    pushSeg({ kind: "BELOW_DIAGRAM", diagram: diag });
  }

  // 4. Final answer block (if not already tucked inside SIDE_BY_SIDE)
  if (!tuckAnswerBeside) {
    if (isMcq) {
      pushSeg({
        kind: "FINAL_ANSWER",
        isMcq: true,
        answerKey: entry.answerKey,
      });
    } else if (hasExplanation) {
      pushSeg({
        kind: "FINAL_ANSWER",
        isMcq: false,
        hasExplanation: true,
        answerKey: formattedAnswerKey,
        inlineMap,
      });
    }
  }

  // Fallback if an essay question has neither explanation nor answer text yet
  if (segments.length === 0) {
    pushSeg({
      kind: "FINAL_ANSWER",
      isMcq,
      answerKey: entry.answerKey || "-",
    });
  }

  return segments;
}

function ExplanationDiagramImage({
  diagram,
  maxWidthMm = 80,
}: {
  diagram: DiagramConfig;
  maxWidthMm?: number;
}) {
  if (!diagram.url) return null;

  const filterParts: string[] = [];
  if (diagram.brightness !== 100) {
    filterParts.push(`brightness(${diagram.brightness}%)`);
  }
  if (diagram.contrast !== 100) {
    filterParts.push(`contrast(${diagram.contrast}%)`);
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={diagram.url}
      alt={diagram.placeholderKey || "Explanation diagram"}
      style={{
        width: `${Math.min(diagram.widthMm, maxWidthMm)}mm`,
        maxWidth: "100%",
        height: "auto",
        display: "block",
        mixBlendMode: diagram.multiplyBlend ? "multiply" : "normal",
        filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
      }}
    />
  );
}

function AlignedExplanationDiagram({
  diagram,
  showEditorGuides,
}: {
  diagram: DiagramConfig;
  showEditorGuides?: boolean;
}) {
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
      className={
        showEditorGuides
          ? "outline outline-1 outline-dashed outline-indigo-300/80"
          : ""
      }
    >
      <ExplanationDiagramImage diagram={diagram} />
    </div>
  );
}

export const AnswerKeySegmentView = memo(function AnswerKeySegmentView({
  segment,
  showEditorGuides = false,
}: {
  segment: AnswerKeySegment;
  showEditorGuides?: boolean;
}) {
  const renderPlaceholder = (key: string) => {
    const diag = segment.inlineMap?.get(key);
    if (!diag) return null;
    return (
      <span className="block w-full">
        <AlignedExplanationDiagram
          diagram={diag}
          showEditorGuides={showEditorGuides}
        />
      </span>
    );
  };

  const hasInline = Boolean(segment.inlineMap && segment.inlineMap.size > 0);

  let content: React.ReactNode = null;

  if (segment.kind === "ABOVE_DIAGRAM" || segment.kind === "BELOW_DIAGRAM") {
    content = segment.diagram ? (
      <AlignedExplanationDiagram
        diagram={segment.diagram}
        showEditorGuides={showEditorGuides}
      />
    ) : null;
  } else if (segment.kind === "TEXT_BLOCK") {
    const bodyEl = segment.text ? (
      <div className={segment.isSubHeading ? "font-bold pt-[0.8mm]" : undefined}>
        <MathText
          text={segment.text}
          renderPlaceholder={hasInline ? renderPlaceholder : undefined}
        />
      </div>
    ) : null;

    content = segment.mark ? (
      <div className="flex items-center justify-between gap-[2mm]">
        <div className="min-w-0 flex-1">{bodyEl}</div>
        <span className="shrink-0 font-bold tabular-nums text-right min-w-[7.5mm]">
          ({segment.mark})
        </span>
      </div>
    ) : (
      bodyEl
    );
  } else if (segment.kind === "SIDE_BY_SIDE" && segment.sideDiagrams?.length) {
    const firstSide = segment.sideDiagrams[0];
    const splitTextPct = firstSide.splitRatioPercent ?? 58;
    const splitImgPct = Math.max(20, 100 - splitTextPct);
    const sideAlignItems =
      firstSide.sideVerticalAlign === "middle"
        ? "center"
        : firstSide.sideVerticalAlign === "bottom"
          ? "flex-end"
          : "flex-start";

    content = (
      <div
        style={{
          display: "flex",
          flexDirection:
            firstSide.sidePosition === "left" ? "row-reverse" : "row",
          alignItems: sideAlignItems,
          gap: "2mm",
          width: "100%",
        }}
      >
        <div
          style={{ width: `${splitTextPct}%`, minWidth: 0 }}
          className="space-y-[1.2mm]"
        >
          {segment.text && (
            <div>
              <MathText
                text={segment.text}
                renderPlaceholder={hasInline ? renderPlaceholder : undefined}
              />
            </div>
          )}
          {segment.tuckAnswerBeside &&
            (segment.isMcq ? (
              <div className="font-bold pt-[0.8mm]">
                පිළිතුර - {segment.answerKey}
              </div>
            ) : segment.hasExplanation ? (
              <div className="pt-[1mm] border-t border-black/20">
                <div className="font-bold text-[0.94em] mb-[0.5mm]">
                  පිළිතුර:
                </div>
                <div className="font-semibold">
                  <MathText
                    text={segment.answerKey || ""}
                    renderPlaceholder={
                      hasInline ? renderPlaceholder : undefined
                    }
                  />
                </div>
              </div>
            ) : null)}
        </div>

        <div
          style={{
            width: `${splitImgPct}%`,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            alignItems:
              firstSide.alignment === "left"
                ? "flex-start"
                : firstSide.alignment === "right"
                  ? "flex-end"
                  : "center",
            gap: "1.5mm",
          }}
        >
          {segment.sideDiagrams.map((diag) => (
            <div
              key={diag.id}
              style={{
                marginTop: `${diag.marginTopMm}mm`,
                marginBottom: `${diag.marginBottomMm}mm`,
                marginLeft: `${diag.marginLeftMm}mm`,
                marginRight: `${diag.marginRightMm}mm`,
                maxWidth: "100%",
              }}
              className={
                showEditorGuides
                  ? "outline outline-1 outline-dashed outline-indigo-300/80"
                  : ""
              }
            >
              <ExplanationDiagramImage diagram={diag} />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (segment.kind === "FINAL_ANSWER") {
    content = segment.isMcq ? (
      <div className="font-bold pt-[0.6mm]">පිළිතුර - {segment.answerKey}</div>
    ) : (
      <div className="pt-[1mm] border-t border-black/20">
        <div className="font-bold text-[0.94em] mb-[0.5mm]">පිළිතුර:</div>
        <div className="font-semibold">
          <MathText
            text={segment.answerKey || ""}
            renderPlaceholder={hasInline ? renderPlaceholder : undefined}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="text-black leading-snug text-left">
      <div className="flex items-start gap-[1.6mm]">
        <span className="shrink-0 font-bold tabular-nums min-w-[5.5mm]">
          {segment.isFirstOfQuestion ? segment.questionNumberLabel : ""}
        </span>
        <div className="min-w-0 flex-1">{content}</div>
      </div>
    </div>
  );
});

interface AnswerKeyItemRendererProps {
  questionNumber: number | string;
  type: QuestionType;
  answerKey: string;
  explanation?: string | null;
  diagrams: DiagramConfig[];
  showEditorGuides?: boolean;
}

export const AnswerKeyItemRenderer = memo(function AnswerKeyItemRenderer({
  questionNumber,
  type,
  answerKey,
  explanation,
  diagrams,
  showEditorGuides = false,
}: AnswerKeyItemRendererProps) {
  const segments = useMemo(
    () =>
      buildAnswerKeySegments({
        id: "preview",
        questionNumber,
        type,
        answerKey,
        explanation,
        diagrams,
      }),
    [questionNumber, type, answerKey, explanation, diagrams]
  );

  return (
    <div className="space-y-[1.2mm]">
      {segments.map((seg) => (
        <AnswerKeySegmentView
          key={seg.key}
          segment={seg}
          showEditorGuides={showEditorGuides}
        />
      ))}
    </div>
  );
});
