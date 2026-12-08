"use client";

import React, { memo, useMemo } from "react";
import type { DiagramConfig, QuestionType } from "@/lib/types";
import { MathText } from "./MathText";
import { formatMarkingExplanation } from "@/lib/formatMarking";

interface AnswerKeyItemRendererProps {
  questionNumber: number | string;
  type: QuestionType;
  answerKey: string;
  explanation?: string | null;
  diagrams: DiagramConfig[];
  showEditorGuides?: boolean;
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

export const AnswerKeyItemRenderer = memo(function AnswerKeyItemRenderer({
  questionNumber,
  type,
  answerKey,
  explanation,
  diagrams,
  showEditorGuides = false,
}: AnswerKeyItemRendererProps) {
  const isMcq = type === "MCQ";
  const hasExplanation = Boolean(explanation?.trim());

  const explanationDiagrams = useMemo(
    () => (diagrams || []).filter((d) => d.target === "EXPLANATION"),
    [diagrams]
  );

  const sideDiagrams = useMemo(
    () => explanationDiagrams.filter((d) => d.placement === "SIDE_BY_SIDE"),
    [explanationDiagrams]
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

  const belowDiagrams = useMemo(
    () =>
      explanationDiagrams.filter(
        (d) =>
          d.placement !== "SIDE_BY_SIDE" &&
          !(d.placement === "INLINE_PLACEHOLDER" && d.placeholderKey)
      ),
    [explanationDiagrams]
  );

  const renderPlaceholder = (key: string) => {
    const diag = inlineMap.get(key);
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

  const formattedExplanation = useMemo(
    () => (hasExplanation ? formatMarkingExplanation(explanation || "") : ""),
    [hasExplanation, explanation]
  );

  const formattedAnswerKey = useMemo(
    () => (!isMcq ? formatMarkingExplanation(answerKey) : ""),
    [isMcq, answerKey]
  );

  const formattedNum =
    typeof questionNumber === "number"
      ? `${String(questionNumber).padStart(2, "0")}.`
      : String(questionNumber);

  const firstSide = sideDiagrams[0];
  const splitTextPct = firstSide?.splitRatioPercent ?? 58;
  const splitImgPct = Math.max(20, 100 - splitTextPct);
  const tuckAnswerBeside =
    sideDiagrams.length > 0 && firstSide?.optionsBesideDiagram !== false;

  const sideAlignItems =
    firstSide?.sideVerticalAlign === "middle"
      ? "center"
      : firstSide?.sideVerticalAlign === "bottom"
        ? "flex-end"
        : "flex-start";

  const mainTextBlock = (
    <>
      {isMcq ? (
        hasExplanation && (
          <div>
            <MathText
              text={formattedExplanation}
              renderPlaceholder={
                inlineMap.size > 0 ? renderPlaceholder : undefined
              }
            />
          </div>
        )
      ) : hasExplanation ? (
        <div>
          <MathText
            text={formattedExplanation}
            renderPlaceholder={
              inlineMap.size > 0 ? renderPlaceholder : undefined
            }
          />
        </div>
      ) : (
        <div>
          <MathText
            text={formattedAnswerKey}
            renderPlaceholder={
              inlineMap.size > 0 ? renderPlaceholder : undefined
            }
          />
        </div>
      )}
    </>
  );

  const finalAnswerBlock = isMcq ? (
    <div className="font-bold pt-[0.8mm]">පිළිතුර - {answerKey}</div>
  ) : hasExplanation ? (
    <div className="pt-[1mm] border-t border-black/20">
      <div className="font-bold text-[0.94em] mb-[0.5mm]">පිළිතුර:</div>
      <div className="font-semibold">
        <MathText
          text={formattedAnswerKey}
          renderPlaceholder={
            inlineMap.size > 0 ? renderPlaceholder : undefined
          }
        />
      </div>
    </div>
  ) : null;

  return (
    <div className="text-black leading-snug text-left">
      <div className="flex items-start gap-[1.6mm]">
        <span className="shrink-0 font-bold tabular-nums min-w-[5.5mm]">
          {formattedNum}
        </span>
        <div className="min-w-0 flex-1 space-y-[1.2mm]">
          {sideDiagrams.length > 0 ? (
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
                {mainTextBlock}
                {tuckAnswerBeside && finalAnswerBlock}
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
                    <ExplanationDiagramImage diagram={diag} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            mainTextBlock
          )}

          {belowDiagrams.length > 0 && (
            <div className="space-y-[1.2mm]">
              {belowDiagrams.map((d) => (
                <AlignedExplanationDiagram
                  key={d.id}
                  diagram={d}
                  showEditorGuides={showEditorGuides}
                />
              ))}
            </div>
          )}

          {!tuckAnswerBeside && finalAnswerBlock}
        </div>
      </div>
    </div>
  );
});
