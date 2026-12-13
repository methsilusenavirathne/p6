"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Edit3,
  Eye,
  Image as ImageIcon,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { QuestionDTO } from "@/lib/types";
import { QUESTION_TYPE_SHORT } from "@/lib/topics";
import {
  compareFingerprints,
  createQuestionFingerprint,
  DUPLICATE_THRESHOLD,
} from "@/lib/similarity";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { MathText } from "@/components/MathText";

interface QuestionPoolClientProps {
  initialQuestions: QuestionDTO[];
  initialTopics: string[];
  initialBatches: string[];
}

export function QuestionPoolClient({
  initialQuestions,
  initialTopics,
  initialBatches,
}: QuestionPoolClientProps) {
  const [questions, setQuestions] = useState<QuestionDTO[]>(initialQuestions);
  const [topics, setTopics] = useState<string[]>(initialTopics);
  const [batches, setBatches] = useState<string[]>(initialBatches);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [topicFilter, setTopicFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [usageFilter, setUsageFilter] = useState("ALL");
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);

  const [previewQuestion, setPreviewQuestion] = useState<QuestionDTO | null>(
    null
  );

  // Detect duplicate / near-duplicate questions within the current pool
  const duplicateInfoById = useMemo(() => {
    const fps = questions.map((q) =>
      createQuestionFingerprint(
        q.bodyText,
        q.options ? q.options.map((o) => o.text).join(" ") : ""
      )
    );
    const map = new Map<
      string,
      { bestScore: number; sameValues: boolean; matchCount: number }
    >();
    for (let i = 0; i < questions.length; i++) {
      for (let j = i + 1; j < questions.length; j++) {
        const { score, sameValues } = compareFingerprints(fps[i], fps[j]);
        if (score >= DUPLICATE_THRESHOLD) {
          const idA = questions[i].id;
          const idB = questions[j].id;
          const prevA = map.get(idA);
          map.set(idA, {
            bestScore: Math.max(prevA?.bestScore ?? 0, score),
            sameValues: Boolean(prevA?.sameValues || sameValues),
            matchCount: (prevA?.matchCount ?? 0) + 1,
          });
          const prevB = map.get(idB);
          map.set(idB, {
            bestScore: Math.max(prevB?.bestScore ?? 0, score),
            sameValues: Boolean(prevB?.sameValues || sameValues),
            matchCount: (prevB?.matchCount ?? 0) + 1,
          });
        }
      }
    }
    return map;
  }, [questions]);

  const duplicateQuestionCount = duplicateInfoById.size;
  const displayedQuestions = useMemo(
    () =>
      duplicatesOnly
        ? questions.filter((q) => duplicateInfoById.has(q.id))
        : questions,
    [duplicatesOnly, questions, duplicateInfoById]
  );

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  const loadQuestions = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (topicFilter !== "ALL") params.set("topic", topicFilter);
      if (difficultyFilter !== "ALL") params.set("difficulty", difficultyFilter);
      if (search.trim()) params.set("search", search.trim());

      if (usageFilter === "unused") {
        params.set("usageStatus", "unused");
      } else if (usageFilter === "used") {
        params.set("usageStatus", "used");
      } else if (usageFilter.startsWith("batch:")) {
        params.set("usedInBatch", usageFilter.slice(6));
      } else if (usageFilter.startsWith("notbatch:")) {
        params.set("notUsedInBatch", usageFilter.slice(9));
      }

      const res = await fetch(`/api/questions?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!res.ok) {
        console.error("Failed to fetch questions:", res.status);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.questions)) setQuestions(data.questions);
      if (Array.isArray(data.topics)) setTopics(data.topics);
      if (Array.isArray(data.batches)) setBatches(data.batches);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("Failed to fetch questions:", err);
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [typeFilter, topicFilter, difficultyFilter, usageFilter, search]);

  useEffect(() => {
    // Skip redundant client fetch on initial SSR load
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      loadQuestions();
    }, search ? 160 : 0);
    return () => clearTimeout(timer);
  }, [loadQuestions, search]);

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        "Delete this question permanently? It will also be removed from saved papers."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/questions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      if (previewQuestion?.id === id) setPreviewQuestion(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-rule">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
            Question pool ({questions.length})
          </h1>
          <p className="text-sm text-muted">
            Filter by type, unit, difficulty, or paper usage history. Usage tags
            are informational so questions can be reused across batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDuplicatesOnly((prev) => !prev)}
            className={duplicatesOnly ? "btn-primary" : "btn-secondary"}
          >
            <AlertTriangle className="h-4 w-4" />
            {duplicatesOnly
              ? `Showing duplicates (${duplicateQuestionCount})`
              : `Check duplicates (${duplicateQuestionCount})`}
          </button>
          <Link href="/import" className="btn-secondary">
            Quick import
          </Link>
          <Link href="/questions/new" className="btn-primary">
            New question
          </Link>
        </div>
      </div>

      {/* Inline Filter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="text"
            aria-label="Search questions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search text, LaTeX, topic…"
            className="field-input pl-9"
          />
        </div>

        <select
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="field-input"
        >
          <option value="ALL">All types</option>
          <option value="MCQ">MCQ</option>
          <option value="STRUCTURED_ESSAY">Structured essay</option>
          <option value="ESSAY">Essay</option>
        </select>

        <select
          aria-label="Filter by topic"
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          className="field-input font-sinhala"
        >
          <option value="ALL">All topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by difficulty"
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="field-input"
        >
          <option value="ALL">All difficulties</option>
          <option value="STANDARD">Standard</option>
          <option value="HARD">Hard</option>
          <option value="VERY_HARD">Very hard</option>
        </select>

        <select
          aria-label="Filter by usage"
          value={usageFilter}
          onChange={(e) => setUsageFilter(e.target.value)}
          className="field-input"
        >
          <option value="ALL">Any usage status</option>
          <option value="unused">Unused only</option>
          <option value="used">Used in any paper</option>
          {batches.map((b) => (
            <option key={`used-${b}`} value={`batch:${b}`}>
              Used in batch {b}
            </option>
          ))}
          {batches.map((b) => (
            <option key={`not-${b}`} value={`notbatch:${b}`}>
              Unused in batch {b}
            </option>
          ))}
        </select>
      </div>

      {/* Ruled Question Ledger */}
      {loading ? (
        <div className="border-t border-ink divide-y divide-rule">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="py-4 space-y-2 animate-pulse">
              <div className="h-3.5 w-36 rounded-sm bg-paper-2" />
              <div className="h-4 w-3/4 rounded-sm bg-paper-2" />
              <div className="h-3 w-1/3 rounded-sm bg-paper-2" />
            </div>
          ))}
        </div>
      ) : displayedQuestions.length === 0 ? (
        <div className="well p-10 text-center space-y-3">
          <p className="text-sm font-medium text-ink">
            {duplicatesOnly
              ? "No duplicate or near-duplicate questions found."
              : "No questions match these filters."}
          </p>
          <div className="flex justify-center gap-2">
            {duplicatesOnly ? (
              <button
                type="button"
                onClick={() => setDuplicatesOnly(false)}
                className="btn-secondary"
              >
                Show all questions
              </button>
            ) : (
              <>
                <Link href="/import" className="btn-secondary">
                  Bulk import from Gemini
                </Link>
                <Link href="/questions/new" className="btn-primary">
                  Create question
                </Link>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="border-t border-ink divide-y divide-rule bg-surface">
          {displayedQuestions.map((q) => {
            const dupInfo = duplicateInfoById.get(q.id);
            return (
              <article
                key={q.id}
                onClick={() => setPreviewQuestion(q)}
                className="cursor-pointer px-4 py-4 hover:bg-paper-2/50 transition-colors duration-150 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-paper-2 px-2 py-0.5 font-medium text-ink">
                      {QUESTION_TYPE_SHORT[q.type] || q.type}
                    </span>

                    {dupInfo && (
                      <span
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium tabular-nums"
                        style={{
                          backgroundColor: "var(--color-warning-bg)",
                          color: "var(--color-warning)",
                        }}
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {dupInfo.bestScore === 100
                          ? "Exact duplicate"
                          : `${dupInfo.bestScore}% similar`}
                        {dupInfo.sameValues ? ", same values" : ""}
                      </span>
                    )}

                  {q.topic && (
                    <span className="font-sinhala text-muted">{q.topic}</span>
                  )}

                  {q.difficulty === "HARD" && (
                    <span
                      className="rounded px-2 py-0.5 font-medium"
                      style={{
                        backgroundColor: "var(--color-warning-bg)",
                        color: "var(--color-warning)",
                      }}
                    >
                      Hard
                    </span>
                  )}
                  {q.difficulty === "VERY_HARD" && (
                    <span
                      className="rounded px-2 py-0.5 font-medium"
                      style={{
                        backgroundColor: "var(--color-danger-bg)",
                        color: "var(--color-danger)",
                      }}
                    >
                      Very hard
                    </span>
                  )}

                  {q.diagrams.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono text-muted">
                      <ImageIcon className="h-3.5 w-3.5" />
                      {q.diagrams.length}
                    </span>
                  )}
                </div>

                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewQuestion(q)}
                    aria-label="Preview question"
                    className="btn-ghost px-2 min-h-8 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <Link
                    href={`/questions/${q.id}/edit`}
                    className="btn-ghost px-2 min-h-8 text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(q.id)}
                    aria-label="Delete question"
                    className="btn-ghost px-1.5 min-h-8 hover:text-[var(--color-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="font-sinhala text-sm text-ink line-clamp-3 leading-relaxed">
                <MathText text={q.bodyText} />
              </div>

              {q.type === "MCQ" && q.options && q.options.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-3 gap-y-1 font-sinhala text-xs text-muted">
                  {q.options.slice(0, 5).map((opt) => {
                    const isAns = q.answerKey.trim() === String(opt.index);
                    return (
                      <div
                        key={opt.index}
                        className={`truncate ${
                          isAns ? "font-semibold text-ink" : ""
                        }`}
                      >
                        <span className="font-mono mr-1">({opt.index})</span>
                        <MathText text={opt.text} inline />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {q.usages && q.usages.length > 0 ? (
                    <>
                      <span className="text-muted">Used in:</span>
                      {q.usages.map((u) => (
                        <Link
                          key={`${u.paperId}-${u.orderIndex}`}
                          href={`/papers/${u.paperId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded border border-rule bg-paper px-2 py-0.5 font-medium text-ink-2 hover:border-ink hover:text-ink transition-colors duration-150"
                        >
                          {u.paperTitle}
                        </Link>
                      ))}
                    </>
                  ) : (
                    <span className="text-muted">Unused</span>
                  )}
                </div>

                <div className="text-muted font-sinhala">
                  <span className="font-sans">Answer: </span>
                  <span className="font-medium text-ink">
                    {q.type === "MCQ"
                      ? `(${q.answerKey})`
                      : q.answerKey.slice(0, 36) +
                        (q.answerKey.length > 36 ? "…" : "")}
                  </span>
                </div>
              </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Rendered Preview Dialog */}
      {previewQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Question preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
          onClick={() => setPreviewQuestion(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded border border-rule bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-rule bg-paper px-5 py-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-paper-2 px-2 py-0.5 font-medium text-ink">
                  {QUESTION_TYPE_SHORT[previewQuestion.type] ||
                    previewQuestion.type}
                </span>
                {previewQuestion.topic && (
                  <span className="font-sinhala font-medium text-ink-2">
                    {previewQuestion.topic}
                  </span>
                )}
                {previewQuestion.difficulty !== "STANDARD" && (
                  <span
                    className="rounded px-2 py-0.5 font-medium"
                    style={
                      previewQuestion.difficulty === "VERY_HARD"
                        ? {
                            backgroundColor: "var(--color-danger-bg)",
                            color: "var(--color-danger)",
                          }
                        : {
                            backgroundColor: "var(--color-warning-bg)",
                            color: "var(--color-warning)",
                          }
                    }
                  >
                    {previewQuestion.difficulty === "VERY_HARD"
                      ? "Very hard"
                      : "Hard"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/questions/${previewQuestion.id}/edit`}
                  className="btn-primary min-h-8 py-1 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit in studio
                </Link>
                <button
                  type="button"
                  onClick={() => setPreviewQuestion(null)}
                  aria-label="Close preview"
                  className="btn-ghost px-1.5 min-h-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              <div className="rounded bg-paper-3 p-5 overflow-x-auto">
                <div
                  className="exam-paper-surface paper-font-abhaya bg-white p-4 text-[10.5pt] mx-auto"
                  style={{
                    width: "100%",
                    maxWidth: "186mm",
                    boxShadow: "var(--shadow-sheet)",
                  }}
                >
                  <QuestionRenderer
                    question={{
                      type: previewQuestion.type,
                      bodyText: previewQuestion.bodyText,
                      options: previewQuestion.options,
                      optionColumns: previewQuestion.optionColumns,
                      diagrams: previewQuestion.diagrams,
                    }}
                    questionNumber={1}
                  />
                </div>
              </div>

              <div className="well p-4 space-y-2.5 text-sm">
                <div className="font-sinhala text-ink">
                  <span className="font-sans text-xs font-medium text-muted mr-2">
                    Answer key
                  </span>
                  {previewQuestion.type === "MCQ" ? (
                    <span className="font-mono font-semibold">
                      ({previewQuestion.answerKey})
                    </span>
                  ) : (
                    <div className="mt-1">
                      <MathText text={previewQuestion.answerKey} />
                    </div>
                  )}
                </div>

                {previewQuestion.explanation && (
                  <div className="pt-2.5 border-t border-rule font-sinhala text-ink-2">
                    <div className="font-sans text-xs font-medium text-muted mb-1">
                      Explanation
                    </div>
                    <MathText text={previewQuestion.explanation} />
                  </div>
                )}
              </div>

              <div className="text-xs space-y-2">
                <div className="font-medium text-muted">
                  Paper usage history
                </div>
                {previewQuestion.usages && previewQuestion.usages.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {previewQuestion.usages.map((u) => (
                      <Link
                        key={`${u.paperId}-${u.orderIndex}`}
                        href={`/papers/${u.paperId}`}
                        className="rounded border border-rule bg-paper px-2.5 py-1 font-medium text-ink hover:border-ink transition-colors duration-150"
                      >
                        {u.paperTitle} (Batch {u.batch}, Q{u.orderIndex})
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted">
                    Not included in any saved paper yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
