"use client";

import React from "react";
import type { PaperHeaderConfig } from "@/lib/types";
import { MathText } from "./MathText";

interface PaperHeaderBlockProps {
  header: PaperHeaderConfig;
  title?: string;
  isAnswerKey?: boolean;
}

export function PaperHeaderBlock({
  header,
  title,
  isAnswerKey = false,
}: PaperHeaderBlockProps) {
  return (
    <div className="exam-header-block border-b-[1.5px] border-black pb-[3mm] mb-[4.5mm] text-black">
      <div className="text-center space-y-[0.8mm]">
        {header.instituteName && (
          <div className="text-[1.25em] font-bold tracking-wide">
            {header.instituteName}
          </div>
        )}
        {header.teacherName && (
          <div className="text-[1.05em] font-semibold">
            {header.teacherName}
          </div>
        )}
        {header.subtitle && (
          <div className="text-[0.95em]">{header.subtitle}</div>
        )}
        {isAnswerKey && (
          <div className="inline-block mt-[1mm] rounded border border-black px-[3mm] py-[0.5mm] text-[0.95em] font-bold">
            පිළිතුරු පත්‍රය සහ විවරණය: Marking Scheme and Answer Key
          </div>
        )}
      </div>

      <div className="mt-[2.5mm] flex flex-wrap items-center justify-between gap-x-[4mm] gap-y-[1mm] border-t border-b border-slate-700 py-[1.4mm] text-[0.9em] font-semibold">
        <div>
          කණ්ඩායම (Batch): <span>{header.batch || "—"}</span>
        </div>
        <div>
          {header.paperNumber || title || "Paper"}
        </div>
        {header.duration && !isAnswerKey && (
          <div>කාලය: {header.duration}</div>
        )}
        {header.date && <div>දිනය: {header.date}</div>}
      </div>

      {!isAnswerKey && header.instructions && (
        <div className="mt-[2mm] text-[0.88em] leading-snug">
          <span className="font-bold">උපදෙස්: </span>
          <MathText text={header.instructions} inline />
        </div>
      )}
    </div>
  );
}
