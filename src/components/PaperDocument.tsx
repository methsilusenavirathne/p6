"use client";

import React, { memo } from "react";
import type {
  PaperHeaderConfig,
  PaperLayoutConfig,
  PaperQuestionDTO,
  PaperType,
} from "@/lib/types";
import { PaperHeaderBlock } from "./PaperHeaderBlock";
import { QuestionRenderer } from "./QuestionRenderer";

interface PaperDocumentProps {
  title: string;
  paperType: PaperType;
  headerConfig: PaperHeaderConfig;
  layoutConfig: PaperLayoutConfig;
  items: PaperQuestionDTO[];
  isScreenPreview?: boolean;
}

export const PaperDocument = memo(function PaperDocument({
  title,
  paperType,
  headerConfig,
  layoutConfig,
  items,
  isScreenPreview = false,
}: PaperDocumentProps) {
  const fontClass =
    layoutConfig.fontFamily === "noto"
      ? "paper-font-noto"
      : "paper-font-abhaya";

  const spacingClass =
    layoutConfig.spacing === "compact"
      ? "paper-spacing-compact"
      : layoutConfig.spacing === "airy"
        ? "paper-spacing-airy"
        : "paper-spacing-normal";

  const useTwoColumns = layoutConfig.columnCount === 2;

  return (
    <div
      className={`exam-paper-surface a4-print-root ${fontClass} ${spacingClass} ${
        isScreenPreview ? "a4-sheet-screen a4-sheet-guides" : ""
      }`}
      style={{
        fontSize: `${layoutConfig.fontSizePt}pt`,
      }}
    >
      <div className="a4-paper-frame">
        {/* Top dark running bar (matching Sri Lankan A/L reference paper) */}
        <div className="a4-paper-topbar">
          <span>{headerConfig.paperNumber || title || "Paper"}</span>
          <span>
            {headerConfig.batch ? `${headerConfig.batch} A/L` : "Paper Class"}
          </span>
        </div>

        <div className="a4-paper-body">
          <PaperHeaderBlock header={headerConfig} title={title} />

          {items.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Add questions from the Question Pool to preview your A4 paper
              here.
            </div>
          ) : (
            <div className={useTwoColumns ? "a4-mcq-columns" : ""}>
              {items.map((item, idx) => {
                const breakClass =
                  item.manualBreakBefore === "PAGE_BREAK"
                    ? "manual-break-page"
                    : item.manualBreakBefore === "COLUMN_BREAK"
                      ? "manual-break-column"
                      : "";

                // In 2-column MIXED papers, Structured/Essay questions span both columns
                const spanFull =
                  useTwoColumns &&
                  paperType === "MIXED" &&
                  item.question.type !== "MCQ";

                return (
                  <div
                    key={`${item.questionId}-${idx}`}
                    className={breakClass}
                    style={spanFull ? { columnSpan: "all" } : undefined}
                  >
                    <QuestionRenderer
                      question={{
                        type: item.question.type,
                        bodyText: item.question.bodyText,
                        options: item.question.options,
                        optionColumns: item.question.optionColumns,
                        diagrams: item.question.diagrams,
                      }}
                      questionNumber={idx + 1}
                      optionOrder={item.optionOrder}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="a4-paper-footer">
          <span>{headerConfig.paperNumber || title}</span>
          <span>
            {[headerConfig.teacherName, headerConfig.instituteName]
              .filter(Boolean)
              .join(" | ")}
          </span>
          <span>{headerConfig.date || headerConfig.batch}</span>
        </div>
      </div>
    </div>
  );
});
