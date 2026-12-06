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
      <div className="flex items-center justify-between text-[0.82em] font-semibold pb-[1.2mm] border-b border-black">
        <span>සියලුම හිමිකම් ඇවිරිණි</span>
        <span>
          {header.batch ? `Batch ${header.batch}` : ""}
          {header.date ? ` | ${header.date}` : ""}
        </span>
      </div>

      <div className="text-center py-[2mm] space-y-[0.6mm]">
        {header.instituteName && (
          <div className="text-[1.35em] font-bold tracking-wide leading-tight">
            {header.instituteName}
          </div>
        )}
        {header.teacherName && (
          <div className="text-[1.08em] font-semibold leading-tight">
            {header.teacherName}
          </div>
        )}
        {isAnswerKey && (
          <div className="inline-block mt-[1.5mm] border border-black px-[3mm] py-[0.5mm] text-[0.95em] font-bold">
            පිළිතුරු පත්‍රය සහ විවරණය: Marking Scheme and Answer Key
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-[4mm] gap-y-[1mm] border-t border-b border-black py-[1.4mm] text-[0.95em] font-bold">
        <div>{header.subtitle || title || "Paper"}</div>
        <div className="flex items-center gap-[4mm]">
          {header.paperNumber && <span>{header.paperNumber}</span>}
          {header.duration && !isAnswerKey && (
            <span>කාලය: {header.duration}</span>
          )}
        </div>
      </div>

      {!isAnswerKey && header.instructions && (
        <div className="mt-[2.5mm] border border-black px-[3mm] py-[1.8mm] text-[0.9em] leading-snug">
          <div className="font-bold underline mb-[0.6mm]">උපදෙස්:</div>
          <MathText text={header.instructions} />
        </div>
      )}
    </div>
  );
}
