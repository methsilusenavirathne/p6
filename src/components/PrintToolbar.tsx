"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText, KeyRound, Printer } from "lucide-react";

interface PrintToolbarProps {
  paperId: string;
  paperTitle: string;
  mode: "paper" | "answers";
}

export function PrintToolbar({ paperId, paperTitle, mode }: PrintToolbarProps) {
  return (
    <div className="no-print sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href={`/papers/${paperId}`} className="btn-secondary min-h-8 py-1 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to composer
          </Link>
          <div className="text-sm font-medium text-ink truncate max-w-[360px]">
            {paperTitle}{" "}
            <span className="font-normal text-muted">
              ({mode === "paper" ? "A4 question paper" : "Aligned answer key"})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {mode === "paper" ? (
            <Link
              href={`/papers/${paperId}/answers`}
              className="btn-secondary min-h-8 py-1 text-xs"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Answer key
            </Link>
          ) : (
            <Link
              href={`/papers/${paperId}/print`}
              className="btn-secondary min-h-8 py-1 text-xs"
            >
              <FileText className="h-3.5 w-3.5" />
              Question paper
            </Link>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary min-h-8 py-1 text-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            Print or save A4 PDF
          </button>
        </div>
      </div>
    </div>
  );
}
