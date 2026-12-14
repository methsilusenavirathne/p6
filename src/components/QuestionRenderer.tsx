"use client";

import React, { memo } from "react";
import { MathText } from "./MathText";
import {
  getOrderedMcqOptions,
  type DiagramConfig,
  type McqOption,
  type OptionColumnLayout,
  type QuestionType,
} from "@/lib/types";
import { resolveEffectiveOptionColumns } from "@/lib/optionLayout";

export interface QuestionRenderData {
  type: QuestionType;
  bodyText: string;
  options: McqOption[] | null;
  optionColumns?: OptionColumnLayout;
  diagrams: DiagramConfig[];
}

interface QuestionRendererProps {
  question: QuestionRenderData;
  questionNumber?: number | string;
  reserveNumberGutter?: boolean;
  optionOrder?: number[] | null;
  autoOptionColumns?: boolean;
  isNarrowColumn?: boolean;
  showEditorGuides?: boolean;
  className?: string;
}

function DiagramImage({
  diagram,
  maxWidthPercent = false,
}: {
  diagram: DiagramConfig;
  maxWidthPercent?: boolean;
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
      alt={diagram.placeholderKey || "Physics diagram"}
      style={{
        width: `${diagram.widthMm}mm`,
        maxWidth: maxWidthPercent ? "100%" : "100%",
        height: "auto",
        display: "block",
        mixBlendMode: diagram.multiplyBlend ? "multiply" : "normal",
        filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
      }}
    />
  );
}

function AlignedDiagramBlock({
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
        showEditorGuides ? "outline outline-1 outline-dashed outline-indigo-300/80" : ""
      }
    >
      <DiagramImage diagram={diagram} />
    </div>
  );
}

function FreeBoxDiagramBlock({
  diagram,
  showEditorGuides,
}: {
  diagram: DiagramConfig;
  showEditorGuides?: boolean;
}) {
  const boxHeight = diagram.freeBoxHeightMm ?? 45;
  const x = diagram.xMm ?? 0;
  const y = diagram.yMm ?? 0;

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: `${boxHeight}mm`,
        marginTop: `${diagram.marginTopMm}mm`,
        marginBottom: `${diagram.marginBottomMm}mm`,
        overflow: "hidden",
      }}
      className={
        showEditorGuides
          ? "border border-dashed border-emerald-400 bg-emerald-50/20"
          : ""
      }
    >
      <div
        style={{
          position: "absolute",
          left: `${x}mm`,
          top: `${y}mm`,
        }}
      >
        <DiagramImage diagram={diagram} />
      </div>
    </div>
  );
}

export const QuestionRenderer = memo(function QuestionRenderer({
  question,
  questionNumber,
  reserveNumberGutter = false,
  optionOrder,
  autoOptionColumns = false,
  isNarrowColumn = false,
  showEditorGuides = false,
  className = "",
}: QuestionRendererProps) {
  const diagrams = (question.diagrams || []).filter(
    (d) => d.target !== "EXPLANATION"
  );

  const aboveDiagrams = diagrams.filter((d) => d.placement === "ABOVE_TEXT");
  const sideDiagrams = diagrams.filter((d) => d.placement === "SIDE_BY_SIDE");
  const wrapDiagrams = diagrams.filter((d) => d.placement === "WRAP_TEXT");
  const belowDiagrams = diagrams.filter((d) => d.placement === "BELOW_TEXT");
  const freeBoxDiagrams = diagrams.filter((d) => d.placement === "FREE_BOX");
  const inlineMap = new Map<string, DiagramConfig>();
  const inlineSideMap = new Map<string, DiagramConfig>();
  const unplacedWrapDiagrams: DiagramConfig[] = [];
  const unplacedMiddleDiagrams: DiagramConfig[] = [];

  for (const d of diagrams) {
    if (d.placement === "INLINE_PLACEHOLDER" && d.placeholderKey) {
      const key = d.placeholderKey.trim();
      const tagPresent = (question.bodyText || "").includes(`[${key}]`);
      if (d.inlineStyle === "SIDE_BY_SIDE") {
        inlineSideMap.set(key, d);
      } else if (tagPresent) {
        inlineMap.set(key, d);
      } else {
        unplacedMiddleDiagrams.push(d);
      }
    } else if (d.placement === "WRAP_TEXT") {
      const key = d.placeholderKey?.trim();
      if (key && (question.bodyText || "").includes(`[${key}]`)) {
        inlineMap.set(key, d);
      } else {
        unplacedWrapDiagrams.push(d);
      }
    }
  }

  const renderFloatingWrapDiagram = (diag: DiagramConfig) => {
    const isLeft = diag.sidePosition === "left";
    const sideGap = isLeft
      ? Math.max(diag.marginRightMm, 3)
      : Math.max(diag.marginLeftMm, 3);
    return (
      <span
        key={diag.id}
        style={{
          float: isLeft ? "left" : "right",
          clear: isLeft ? "left" : "right",
          width: `${diag.widthMm}mm`,
          maxWidth: "65%",
          marginTop: `${diag.marginTopMm}mm`,
          marginBottom: `${Math.max(diag.marginBottomMm, 1.5)}mm`,
          marginLeft: isLeft ? `${diag.marginLeftMm}mm` : `${sideGap}mm`,
          marginRight: isLeft ? `${sideGap}mm` : `${diag.marginRightMm}mm`,
        }}
        className={
          showEditorGuides
            ? "outline outline-1 outline-dashed outline-indigo-300/80"
            : ""
        }
      >
        <DiagramImage diagram={diag} maxWidthPercent />
      </span>
    );
  };

  const renderPlaceholder = (key: string) => {
    const diag = inlineMap.get(key);
    if (!diag) return null;
    if (diag.placement === "WRAP_TEXT") {
      return renderFloatingWrapDiagram(diag);
    }
    return (
      <span className="block w-full">
        <AlignedDiagramBlock
          diagram={diag}
          showEditorGuides={showEditorGuides}
        />
      </span>
    );
  };

  const formattedNum =
    questionNumber !== undefined && questionNumber !== ""
      ? typeof questionNumber === "number"
        ? `${String(questionNumber).padStart(2, "0")}.`
        : `${questionNumber}`
      : null;

  const firstSide = sideDiagrams[0];
  const splitTextPct = firstSide?.splitRatioPercent ?? 62;
  const splitImgPct = Math.max(15, 100 - splitTextPct);

  const orderedOptions =
    question.type === "MCQ"
      ? getOrderedMcqOptions(question.options, optionOrder)
      : [];

  const putOptionsBeside =
    sideDiagrams.length > 0 &&
    question.type === "MCQ" &&
    orderedOptions.length > 0 &&
    firstSide?.optionsBesideDiagram !== false;

  const optionsTopGapMm = putOptionsBeside
    ? (firstSide?.optionsTopGapMm ?? 3)
    : 2;
  const optionsVerticalAlign = firstSide?.optionsVerticalAlign ?? "top";

  const optionCols = resolveEffectiveOptionColumns(
    question.optionColumns,
    orderedOptions,
    autoOptionColumns,
    isNarrowColumn || (putOptionsBeside && splitTextPct <= 68)
  );
  const optionGridStyle: React.CSSProperties =
    optionCols === 5
      ? {
        display: "grid",
        gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
        gap: "1.5mm 2.5mm",
      }
      : optionCols === 3
        ? {
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "1.4mm 3mm",
        }
        : optionCols === 2
          ? {
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "1.2mm 4mm",
          }
          : {
            display: "flex",
            flexDirection: "column",
            gap: "1mm",
          };

  const renderSectionedBody = () => {
    const hasWrap = wrapDiagrams.length > 0;
    if (inlineSideMap.size === 0) {
      if (unplacedMiddleDiagrams.length > 0) {
        // Auto-place unanchored "In text (middle)" diagrams cleanly at the midpoint of the question
        const lines = (question.bodyText || "").split("\n");
        const midIdx = Math.max(1, Math.ceil(lines.length / 2));
        const topText = lines.slice(0, midIdx).join("\n");
        const bottomText = lines.slice(midIdx).join("\n");
        return (
          <div
            className="exam-question-body min-w-0"
            style={hasWrap ? { display: "flow-root" } : undefined}
          >
            {unplacedWrapDiagrams.map((diag) =>
              renderFloatingWrapDiagram(diag)
            )}
            {topText && (
              <MathText
                text={topText}
                renderPlaceholder={
                  inlineMap.size > 0 ? renderPlaceholder : undefined
                }
              />
            )}
            {unplacedMiddleDiagrams.map((diag) => (
              <AlignedDiagramBlock
                key={diag.id}
                diagram={diag}
                showEditorGuides={showEditorGuides}
              />
            ))}
            {bottomText && (
              <MathText
                text={bottomText}
                renderPlaceholder={
                  inlineMap.size > 0 ? renderPlaceholder : undefined
                }
              />
            )}
          </div>
        );
      }

      return (
        <div
          className="exam-question-body min-w-0"
          style={hasWrap ? { display: "flow-root" } : undefined}
        >
          {unplacedWrapDiagrams.map((diag) => renderFloatingWrapDiagram(diag))}
          <MathText
            text={question.bodyText}
            renderPlaceholder={inlineMap.size > 0 ? renderPlaceholder : undefined}
          />
        </div>
      );
    }

    const sections = (question.bodyText || "").split(/\n\s*\n/);
    return (
      <div className="space-y-[2mm] min-w-0">
        {sections.map((rawSection, sIdx) => {
          const matchedSideDiagrams: DiagramConfig[] = [];
          const cleanedText = rawSection
            .replace(/\[((?:EXP_)?IMG_[A-Za-z0-9_-]+)\]/g, (full, key: string) => {
              const found = inlineSideMap.get(key.trim());
              if (found) {
                matchedSideDiagrams.push(found);
                return "";
              }
              return full;
            })
            .trim();

          if (matchedSideDiagrams.length === 0) {
            return (
              <div key={`sec-${sIdx}`} className="exam-question-body min-w-0">
                <MathText
                  text={rawSection}
                  renderPlaceholder={
                    inlineMap.size > 0 ? renderPlaceholder : undefined
                  }
                />
              </div>
            );
          }

          const lead = matchedSideDiagrams[0];
          const secTextPct = lead.splitRatioPercent ?? 62;
          const secImgPct = Math.max(15, 100 - secTextPct);
          const secAlignItems =
            lead.sideVerticalAlign === "middle"
              ? "center"
              : lead.sideVerticalAlign === "bottom"
                ? "flex-end"
                : "flex-start";

          return (
            <div
              key={`sec-${sIdx}`}
              style={{
                display: "flex",
                flexDirection:
                  lead.sidePosition === "left" ? "row-reverse" : "row",
                alignItems: secAlignItems,
                gap: "2.5mm",
                width: "100%",
              }}
            >
              <div
                className="exam-question-body min-w-0"
                style={{ width: `${secTextPct}%` }}
              >
                <MathText
                  text={cleanedText}
                  renderPlaceholder={
                    inlineMap.size > 0 ? renderPlaceholder : undefined
                  }
                />
              </div>
              <div
                style={{
                  width: `${secImgPct}%`,
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems:
                    lead.alignment === "left"
                      ? "flex-start"
                      : lead.alignment === "right"
                        ? "flex-end"
                        : "center",
                  gap: "2mm",
                }}
              >
                {matchedSideDiagrams.map((diag) => (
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
                    <DiagramImage diagram={diag} maxWidthPercent />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const bodyBlock = renderSectionedBody();

  const optionsBlock =
    question.type === "MCQ" && orderedOptions.length > 0 ? (
      <div
        style={{
          marginTop:
            putOptionsBeside && optionsVerticalAlign === "middle"
              ? "auto"
              : putOptionsBeside && optionsVerticalAlign === "bottom"
                ? "auto"
                : `${optionsTopGapMm}mm`,
          marginBottom:
            putOptionsBeside && optionsVerticalAlign === "middle"
              ? "auto"
              : undefined,
          paddingTop:
            putOptionsBeside && optionsVerticalAlign !== "top"
              ? `${optionsTopGapMm}mm`
              : undefined,
          ...optionGridStyle,
        }}
      >
        {orderedOptions.map((opt, displayIdx) => (
          <div
            key={opt.index}
            className="flex items-start gap-[1.4mm] min-w-0"
          >
            <span className="shrink-0 tabular-nums">({displayIdx + 1})</span>
            <div className="min-w-0 flex-1">
              {opt.text && <MathText text={opt.text} inline />}
              {opt.diagramUrl && (
                <div className="mt-[1mm]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={opt.diagramUrl}
                    alt={`Option ${displayIdx + 1}`}
                    style={{
                      maxWidth: "100%",
                      maxHeight: optionCols === 5 ? "18mm" : "28mm",
                      width: "auto",
                      height: "auto",
                      mixBlendMode: "multiply",
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    ) : null;

  return (
    <div className={`exam-question-block text-black ${className}`}>
      <div className="flex items-start gap-[1.8mm]">
        {(formattedNum || reserveNumberGutter) && (
          <div className="shrink-0 font-semibold tabular-nums select-none min-w-[6mm]">
            {formattedNum ?? ""}
          </div>
        )}

        <div className="min-w-0 flex-1">
          {/* ABOVE_TEXT diagrams */}
          {aboveDiagrams.map((diag) => (
            <AlignedDiagramBlock
              key={diag.id}
              diagram={diag}
              showEditorGuides={showEditorGuides}
            />
          ))}

          {/* Body Text (+ optional SIDE_BY_SIDE non-breaking layout) */}
          {sideDiagrams.length > 0 ? (
            <div
              style={{
                display: "flex",
                flexDirection:
                  firstSide.sidePosition === "left" ? "row-reverse" : "row",
                alignItems: putOptionsBeside ? "stretch" : "flex-start",
                gap: "2.5mm",
                width: "100%",
              }}
            >
              <div
                style={{
                  width: `${splitTextPct}%`,
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {bodyBlock}
                {putOptionsBeside && optionsBlock}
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
                  gap: "2mm",
                }}
              >
                {sideDiagrams.map((diag) => (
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
                    <DiagramImage diagram={diag} maxWidthPercent />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            bodyBlock
          )}

          {/* BELOW_TEXT diagrams */}
          {belowDiagrams.map((diag) => (
            <AlignedDiagramBlock
              key={diag.id}
              diagram={diag}
              showEditorGuides={showEditorGuides}
            />
          ))}

          {/* FREE_BOX fixed-height non-breaking diagrams */}
          {freeBoxDiagrams.map((diag) => (
            <FreeBoxDiagramBlock
              key={diag.id}
              diagram={diag}
              showEditorGuides={showEditorGuides}
            />
          ))}

          {/* MCQ Options (full-width below when not placed beside side diagram) */}
          {!putOptionsBeside && optionsBlock}
        </div>
      </div>
    </div>
  );
});
