"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Save, SlidersHorizontal } from "lucide-react";
import type { PaperDTO } from "@/lib/types";
import { PrintToolbar } from "./PrintToolbar";
import { AnswerKeyDocument } from "./AnswerKeyDocument";

interface AnswerKeyWorkspaceProps {
  paper: PaperDTO;
}

export function AnswerKeyWorkspace({ paper }: AnswerKeyWorkspaceProps) {
  const defaultShowCover =
    paper.layoutConfig.answerKeyShowCover !== undefined
      ? paper.layoutConfig.answerKeyShowCover
      : paper.paperType !== "ESSAY_COMBINED";

  const [showCoverPage, setShowCoverPage] = useState<boolean>(defaultShowCover);
  const [hiddenIds, setHiddenIds] = useState<string[]>(
    paper.layoutConfig.answerKeyHiddenIds ?? []
  );
  const [panelOpen, setPanelOpen] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hiddenSet = useMemo(() => new Set(hiddenIds), [hiddenIds]);
  const totalCount = paper.questions.length;
  const includedCount = totalCount - hiddenIds.filter((id) =>
    paper.questions.some((pq) => pq.questionId === id)
  ).length;

  const toggleQuestion = (questionId: string) => {
    setHiddenIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
  };

  const selectAll = () => setHiddenIds([]);
  const clearAll = () => setHiddenIds(paper.questions.map((pq) => pq.questionId));
  const selectHardOnly = () => {
    const toHide = paper.questions
      .filter((pq) => pq.question.difficulty === "STANDARD")
      .map((pq) => pq.questionId);
    setHiddenIds(toHide);
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const nextLayoutConfig = {
        ...paper.layoutConfig,
        answerKeyShowCover: showCoverPage,
        answerKeyHiddenIds: hiddenIds,
      };
      const res = await fetch(`/api/papers/${paper.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: paper.title,
          batch: paper.batch,
          paperType: paper.paperType,
          headerConfig: paper.headerConfig,
          layoutConfig: nextLayoutConfig,
          questions: paper.questions.map((pq) => ({
            questionId: pq.questionId,
            manualBreakBefore: pq.manualBreakBefore,
            optionOrder: pq.optionOrder,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save answer key settings.");
      }
      setSavedNotice("Settings saved.");
      setTimeout(() => setSavedNotice(null), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper-3 print:bg-white">
      <PrintToolbar
        paperId={paper.id}
        paperTitle={paper.title}
        mode="answers"
      />

      {/* Answer Key Customization Bar (hidden when printing or exporting PDF) */}
      <div className="no-print mx-auto max-w-[920px] px-4 pt-5">
        <div className="panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-paper px-4 py-2.5 border-b border-rule">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPanelOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-ink"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-muted" />
                <span>Customize answer key</span>
                {panelOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-muted" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-muted" />
                )}
              </button>
              <span className="text-xs text-muted tabular-nums">
                ({includedCount}/{totalCount} included)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {savedNotice && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--color-success-bg)",
                    color: "var(--color-success)",
                  }}
                >
                  <Check className="h-3 w-3" />
                  {savedNotice}
                </span>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveSettings}
                className="btn-secondary min-h-7 py-1 px-2.5 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving…" : "Save settings"}
              </button>
            </div>
          </div>

          {panelOpen && (
            <div className="p-4 space-y-3.5 text-xs">
              {error && (
                <div
                  role="alert"
                  className="rounded border px-3 py-2 text-xs"
                  style={{
                    borderColor: "var(--color-danger-rule)",
                    backgroundColor: "var(--color-danger-bg)",
                    color: "var(--color-danger)",
                  }}
                >
                  {error}
                </div>
              )}

              {/* Front Cover Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-rule">
                <label className="inline-flex items-center gap-2 font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCoverPage}
                    onChange={(e) => setShowCoverPage(e.target.checked)}
                    className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                  />
                  <span>
                    Include Page 1 cover &amp; quick answer table
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="btn-ghost min-h-7 px-2 py-1 text-xs"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={selectHardOnly}
                    className="btn-ghost min-h-7 px-2 py-1 text-xs"
                    title="Include explanations only for Hard and Very hard questions"
                  >
                    Hard only
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="btn-ghost min-h-7 px-2 py-1 text-xs"
                  >
                    Skip all
                  </button>
                </div>
              </div>

              {/* Per-Question Explanation Picker */}
              {totalCount > 0 && (
                <div className="space-y-2">
                  <div className="text-muted">
                    Click any question number to include or skip its explanation
                    in the marking scheme:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {paper.questions.map((pq, idx) => {
                      const included = !hiddenSet.has(pq.questionId);
                      const diff = pq.question.difficulty;
                      const num = String(idx + 1).padStart(2, "0");
                      return (
                        <button
                          key={pq.id}
                          type="button"
                          onClick={() => toggleQuestion(pq.questionId)}
                          title={`Q${num} (${pq.question.topic || pq.question.type}) - click to ${included ? "skip" : "include"}`}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium tabular-nums transition-colors duration-150 ${
                            included
                              ? "border-ink bg-ink text-surface"
                              : "border-rule-2 bg-paper text-muted line-through hover:border-ink-2 hover:text-ink"
                          }`}
                        >
                          <span>{num}</span>
                          {diff === "HARD" && (
                            <span
                              className="text-[10px] font-semibold"
                              style={{
                                color: included
                                  ? "var(--color-warning-bg)"
                                  : "var(--color-warning)",
                              }}
                            >
                              H
                            </span>
                          )}
                          {diff === "VERY_HARD" && (
                            <span
                              className="text-[10px] font-semibold"
                              style={{
                                color: included
                                  ? "var(--color-danger-bg)"
                                  : "var(--color-danger)",
                              }}
                            >
                              VH
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="py-6 px-4 print:p-0">
        <AnswerKeyDocument
          paper={paper}
          showCoverPage={showCoverPage}
          hiddenExplanationIds={hiddenIds}
        />
      </div>
    </div>
  );
}
