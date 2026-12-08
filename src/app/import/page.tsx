"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  Edit3,
  ExternalLink,
  FileText,
  ImagePlus,
  Save,
  Trash2,
} from "lucide-react";
import {
  GEMINI_PROMPT_TEMPLATE,
  parseTaggedQuestions,
  SAMPLE_GEMINI_PASTE,
  type ParsedQuestionDraft,
} from "@/lib/parser";
import {
  createDefaultDiagram,
  type DiagramConfig,
  type DiagramTarget,
  type Difficulty,
  type QuestionType,
} from "@/lib/types";
import { QUESTION_TYPE_SHORT } from "@/lib/topics";
import {
  compareFingerprints,
  createQuestionFingerprint,
  DUPLICATE_THRESHOLD,
  type DuplicateMatch,
} from "@/lib/similarity";
import { QuestionRenderer } from "@/components/QuestionRenderer";
import { uploadImageFile } from "@/components/DiagramManager";
import { MathText } from "@/components/MathText";

export default function QuickImportPage() {
  const [rawText, setRawText] = useState("");
  const [drafts, setDrafts] = useState<ParsedQuestionDraft[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicatesByDraft, setDuplicatesByDraft] = useState<
    Record<string, Array<DuplicateMatch & { inBatchIndex?: number }>>
  >({});

  const checkDraftDuplicates = async (parsed: ParsedQuestionDraft[]) => {
    setCheckingDuplicates(true);
    try {
      const batchMap: Record<
        string,
        Array<DuplicateMatch & { inBatchIndex?: number }>
      > = {};
      const fps = parsed.map((d) =>
        createQuestionFingerprint(
          d.bodyText,
          d.options ? d.options.map((o) => o.text).join(" ") : ""
        )
      );
      for (let i = 0; i < parsed.length; i++) {
        for (let j = 0; j < i; j++) {
          const { score, sameValues } = compareFingerprints(fps[i], fps[j]);
          if (score >= DUPLICATE_THRESHOLD) {
            if (!batchMap[parsed[i].localId]) batchMap[parsed[i].localId] = [];
            batchMap[parsed[i].localId].push({
              id: `batch-${j}`,
              bodyText: parsed[j].bodyText,
              topic: parsed[j].topic,
              type: parsed[j].type,
              score,
              sameValues,
              usages: [],
              inBatchIndex: j + 1,
            });
          }
        }
      }

      const res = await fetch("/api/questions/duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: parsed.map((d) => ({
            key: d.localId,
            bodyText: d.bodyText,
            options: d.options,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const serverResults = (data?.results ?? {}) as Record<
          string,
          DuplicateMatch[]
        >;
        for (const d of parsed) {
          const existing = serverResults[d.localId] ?? [];
          if (existing.length > 0) {
            batchMap[d.localId] = [
              ...(batchMap[d.localId] ?? []),
              ...existing,
            ].sort((a, b) => b.score - a.score);
          }
        }
      }
      setDuplicatesByDraft(batchMap);
    } catch {
      // Non-blocking duplicate check
    } finally {
      setCheckingDuplicates(false);
    }
  };

  const handleParse = () => {
    setError(null);
    setSavedCount(null);
    setDuplicatesByDraft({});
    const parsed = parseTaggedQuestions(rawText);
    if (parsed.length === 0) {
      setError(
        "No question blocks were found. Separate each question with === on its own line."
      );
      return;
    }
    setDrafts(parsed);
    void checkDraftDuplicates(parsed);
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(GEMINI_PROMPT_TEMPLATE);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const updateDraft = (
    localId: string,
    updater: (d: ParsedQuestionDraft) => ParsedQuestionDraft
  ) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.localId !== localId) return d;
        const next = updater(d);
        const errs: string[] = [];
        if (!next.bodyText.trim()) errs.push("Missing Q: question text");
        if (!next.answerKey.trim()) errs.push("Missing ANS: answer key");
        return { ...next, errors: errs };
      })
    );
  };

  const removeDraft = (localId: string) => {
    setDrafts((prev) => prev.filter((d) => d.localId !== localId));
  };

  const attachImagesToDraft = async (
    localId: string,
    files: File[],
    diagramTarget: DiagramTarget = "QUESTION"
  ) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) return;

    setUploadingId(localId);
    setError(null);
    try {
      const target = drafts.find((d) => d.localId === localId);
      const isMcq = target?.type === "MCQ";
      const existingForTarget = (target?.diagrams ?? []).filter(
        (d) => (d.target ?? "QUESTION") === diagramTarget
      );
      let nextIdx = existingForTarget.length + 1;
      const added: DiagramConfig[] = [];
      for (const f of images) {
        const url = await uploadImageFile(f);
        added.push(createDefaultDiagram(url, nextIdx, isMcq, diagramTarget));
        nextIdx += 1;
      }
      updateDraft(localId, (d) => ({
        ...d,
        diagrams: [...d.diagrams, ...added],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploadingId(null);
    }
  };

  const handleSaveAll = async () => {
    setError(null);
    const invalid = drafts.filter((d) => d.errors.length > 0);
    if (invalid.length > 0) {
      setError(
        `${invalid.length} item(s) are missing required fields. Fix or remove them before saving.`
      );
      return;
    }

    setSavingAll(true);
    try {
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questions: drafts.map((d) => ({
            type: d.type,
            topic: d.topic,
            difficulty: d.difficulty,
            bodyText: d.bodyText,
            options: d.type === "MCQ" ? d.options : null,
            optionColumns: d.optionColumns,
            answerKey: d.answerKey,
            explanation: d.explanation || null,
            diagrams: d.diagrams,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save imported questions.");
      }

      setSavedCount(data.count ?? drafts.length);
      setDrafts([]);
      setRawText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk save failed.");
    } finally {
      setSavingAll(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-rule">
        <div className="space-y-1 max-w-[680px]">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Quick import
          </h1>
          <p className="text-sm text-muted">
            Paste formatted blocks from Gemini, verify live Sinhala and KaTeX
            rendering, attach diagrams with Ctrl+V, and save to the pool.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="btn-secondary"
          >
            {copiedPrompt ? (
              <Check className="h-4 w-4 text-[var(--color-success)]" />
            ) : (
              <ClipboardCopy className="h-4 w-4" />
            )}
            {copiedPrompt ? "Prompt copied" : "Copy Gemini prompt"}
          </button>

          <button
            type="button"
            onClick={() => setRawText(SAMPLE_GEMINI_PASTE)}
            className="btn-secondary"
          >
            <FileText className="h-4 w-4" />
            Load sample blocks
          </button>
        </div>
      </div>

      {savedCount !== null && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded border px-4 py-3 text-sm"
          style={{
            borderColor: "var(--color-success-rule)",
            backgroundColor: "var(--color-success-bg)",
            color: "var(--color-success)",
          }}
        >
          <span className="font-medium">
            Saved {savedCount} question{savedCount === 1 ? "" : "s"} to the
            question pool.
          </span>
          <Link
            href="/questions"
            className="font-medium underline underline-offset-4"
          >
            Open question pool
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded border px-4 py-3 text-sm"
          style={{
            borderColor: "var(--color-danger-rule)",
            backgroundColor: "var(--color-danger-bg)",
            color: "var(--color-danger)",
          }}
        >
          {error}
        </div>
      )}

      {/* Paste Box */}
      <div className="panel p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor="import-raw" className="text-sm font-medium text-ink">
            Tagged question blocks (separated by{" "}
            <span className="font-mono">===</span>)
          </label>
          <span className="text-xs text-muted">
            Tags: TYPE, DIFFICULTY, TOPIC, Q, 1 to 5, ANS, EXP
          </span>
        </div>

        <textarea
          id="import-raw"
          rows={11}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder={`===\nTYPE: MCQ\nDIFFICULTY: HARD\nTOPIC: චලිතය\nQ: ස්කන්ධය $2\\text{ kg}$ වන වස්තුවක් මත $10\\text{ N}$ බලයක් යෙදූ විට...\n1: $2\\text{ m s}^{-2}$\n2: $5\\text{ m s}^{-2}$\n3: $10\\text{ m s}^{-2}$\n4: $20\\text{ m s}^{-2}$\n5: $0.2\\text{ m s}^{-2}$\nANS: 2\nEXP: $F = ma$ සමීකරණයට අනුව...\n===`}
          className="field-input font-mono text-xs leading-relaxed py-3"
        />

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => {
              setRawText("");
              setDrafts([]);
              setError(null);
            }}
            className="btn-ghost text-xs text-muted"
          >
            Clear input
          </button>

          <button
            type="button"
            onClick={handleParse}
            className="btn-primary"
          >
            Parse questions
          </button>
        </div>
      </div>

      {/* Parsed Preview Cards */}
      {drafts.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-ink">
            <div>
              <h2 className="text-base font-semibold text-ink tabular-nums">
                Parsed questions ({drafts.length})
                {checkingDuplicates && (
                  <span className="ml-2 text-xs font-normal text-muted">
                    Checking for duplicates…
                  </span>
                )}
                {!checkingDuplicates &&
                  drafts.some(
                    (d) => (duplicatesByDraft[d.localId]?.length ?? 0) > 0
                  ) && (
                    <span
                      className="ml-2 rounded px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: "var(--color-warning-bg)",
                        color: "var(--color-warning)",
                      }}
                    >
                      {
                        drafts.filter(
                          (d) => (duplicatesByDraft[d.localId]?.length ?? 0) > 0
                        ).length
                      }{" "}
                      possible duplicate(s)
                    </span>
                  )}
              </h2>
              <p className="text-xs text-muted">
                Click any diagram zone below and press Ctrl+V to paste a
                screenshot.
              </p>
            </div>

            <button
              type="button"
              disabled={savingAll}
              onClick={handleSaveAll}
              className="btn-primary"
            >
              <Save className="h-4 w-4" />
              {savingAll
                ? "Saving…"
                : `Save all (${drafts.length}) to question pool`}
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {drafts.map((card, idx) => {
              const isEditing = editingId === card.localId;
              return (
                <div
                  key={card.localId}
                  className="panel overflow-hidden flex flex-col"
                  style={
                    card.errors.length > 0
                      ? { borderColor: "var(--color-danger-rule)" }
                      : undefined
                  }
                >
                  {/* Card Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-ink tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="rounded bg-paper-2 px-2 py-0.5 font-medium text-ink-2">
                        {QUESTION_TYPE_SHORT[card.type] || card.type}
                      </span>
                      {card.topic && (
                        <span className="font-sinhala text-muted">
                          {card.topic}
                        </span>
                      )}
                      {card.difficulty !== "STANDARD" && (
                        <span
                          className="rounded px-2 py-0.5 font-medium"
                          style={
                            card.difficulty === "VERY_HARD"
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
                          {card.difficulty === "VERY_HARD"
                            ? "Very hard"
                            : "Hard"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingId(isEditing ? null : card.localId)
                        }
                        className="btn-ghost text-xs py-1 min-h-7"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {isEditing ? "Done" : "Edit"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraft(card.localId)}
                        aria-label="Remove parsed question"
                        className="btn-ghost px-1.5 min-h-7 hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {card.errors.length > 0 && (
                    <div
                      className="px-4 py-2 text-xs font-medium border-b"
                      style={{
                        backgroundColor: "var(--color-danger-bg)",
                        borderColor: "var(--color-danger-rule)",
                        color: "var(--color-danger)",
                      }}
                    >
                      {card.errors.join(". ")}
                    </div>
                  )}

                  {/* Body */}
                  <div className="p-4 flex-1 space-y-3">
                    {(duplicatesByDraft[card.localId]?.length ?? 0) > 0 && (
                      <div
                        className="rounded border px-3 py-2 text-xs space-y-1.5"
                        style={{
                          borderColor: "var(--color-warning-rule)",
                          backgroundColor: "var(--color-warning-bg)",
                          color: "var(--color-warning)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Possible duplicate
                          </span>
                          <button
                            type="button"
                            onClick={() => removeDraft(card.localId)}
                            className="underline underline-offset-2 font-medium"
                          >
                            Remove from import
                          </button>
                        </div>
                        {duplicatesByDraft[card.localId]
                          .slice(0, 2)
                          .map((m) => (
                            <div
                              key={m.id}
                              className="flex items-start justify-between gap-2 rounded border border-rule bg-surface px-2.5 py-1.5 text-ink"
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold tabular-nums">
                                    {m.score === 100
                                      ? "Exact match"
                                      : `${m.score}% similar`}
                                  </span>
                                  {m.sameValues && (
                                    <span className="rounded bg-paper-2 px-1 py-0.5 text-[11px] text-ink-2">
                                      Same values
                                    </span>
                                  )}
                                  {m.inBatchIndex !== undefined && (
                                    <span className="text-muted">
                                      Matches #{m.inBatchIndex} in this paste
                                    </span>
                                  )}
                                </div>
                                <div className="font-sinhala text-ink-2 line-clamp-2">
                                  <MathText text={m.bodyText} />
                                </div>
                              </div>
                              {m.inBatchIndex === undefined && (
                                <Link
                                  href={`/questions/${m.id}/edit`}
                                  target="_blank"
                                  className="btn-ghost px-1.5 min-h-6 text-xs shrink-0"
                                >
                                  Open
                                  <ExternalLink className="h-3 w-3" />
                                </Link>
                              )}
                            </div>
                          ))}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="space-y-2.5 text-xs">
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={card.type}
                            onChange={(e) =>
                              updateDraft(card.localId, (d) => ({
                                ...d,
                                type: e.target.value as QuestionType,
                              }))
                            }
                            className="field-input min-h-8 py-1 text-xs"
                          >
                            <option value="MCQ">MCQ</option>
                            <option value="STRUCTURED_ESSAY">Structured</option>
                            <option value="ESSAY">Essay</option>
                          </select>

                          <input
                            type="text"
                            value={card.topic}
                            onChange={(e) =>
                              updateDraft(card.localId, (d) => ({
                                ...d,
                                topic: e.target.value,
                              }))
                            }
                            placeholder="Topic"
                            className="field-input font-sinhala min-h-8 py-1 text-xs"
                          />

                          <select
                            value={card.difficulty}
                            onChange={(e) =>
                              updateDraft(card.localId, (d) => ({
                                ...d,
                                difficulty: e.target.value as Difficulty,
                              }))
                            }
                            className="field-input min-h-8 py-1 text-xs"
                          >
                            <option value="STANDARD">Standard</option>
                            <option value="HARD">Hard</option>
                            <option value="VERY_HARD">Very hard</option>
                          </select>
                        </div>

                        <textarea
                          rows={4}
                          value={card.bodyText}
                          onChange={(e) =>
                            updateDraft(card.localId, (d) => ({
                              ...d,
                              bodyText: e.target.value,
                            }))
                          }
                          className="field-input font-sinhala py-1.5"
                        />

                        {card.type === "MCQ" && card.options && (
                          <div className="space-y-1.5">
                            {card.options.map((opt) => (
                              <div
                                key={opt.index}
                                className="flex items-center gap-1.5"
                              >
                                <span className="w-6 font-mono text-muted">
                                  ({opt.index})
                                </span>
                                <input
                                  type="text"
                                  value={opt.text}
                                  onChange={(e) =>
                                    updateDraft(card.localId, (d) => ({
                                      ...d,
                                      options:
                                        d.options?.map((o) =>
                                          o.index === opt.index
                                            ? { ...o, text: e.target.value }
                                            : o
                                        ) ?? null,
                                    }))
                                  }
                                  className="field-input font-sinhala min-h-8 py-1"
                                />
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="text-muted">Answer key</label>
                            <input
                              type="text"
                              value={card.answerKey}
                              onChange={(e) =>
                                updateDraft(card.localId, (d) => ({
                                  ...d,
                                  answerKey: e.target.value,
                                }))
                              }
                              className="field-input font-sinhala mt-0.5 min-h-8 py-1"
                            />
                          </div>
                          <div>
                            <label className="text-muted">
                              Explanation (optional)
                            </label>
                            <input
                              type="text"
                              value={card.explanation}
                              onChange={(e) =>
                                updateDraft(card.localId, (d) => ({
                                  ...d,
                                  explanation: e.target.value,
                                }))
                              }
                              className="field-input font-sinhala mt-0.5 min-h-8 py-1"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="exam-paper-surface paper-font-abhaya text-[10.5pt] leading-relaxed">
                        <QuestionRenderer
                          question={{
                            type: card.type,
                            bodyText: card.bodyText,
                            options: card.options,
                            optionColumns: card.optionColumns,
                            diagrams: card.diagrams,
                          }}
                          questionNumber={idx + 1}
                        />
                      </div>
                    )}

                    {/* Answer & Explanation */}
                    <div className="well px-3 py-2 text-xs space-y-1">
                      <div className="font-medium text-ink font-sinhala">
                        <span className="font-sans text-muted mr-1">
                          Answer:
                        </span>
                        {card.type === "MCQ" ? (
                          <span className="font-mono">
                            ({card.answerKey || "missing"})
                          </span>
                        ) : (
                          <MathText text={card.answerKey || "missing"} inline />
                        )}
                      </div>
                      {card.explanation && (
                        <div className="text-ink-2 font-sinhala">
                          <span className="font-sans text-muted mr-1">
                            Explanation:
                          </span>
                          <MathText text={card.explanation} inline />
                        </div>
                      )}
                      {card.diagrams.some((d) => d.target === "EXPLANATION") && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {card.diagrams
                            .filter((d) => d.target === "EXPLANATION")
                            .map((d) => (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                key={d.id}
                                src={d.url}
                                alt="Answer key diagram"
                                style={{
                                  width: `${Math.min(d.widthMm, 82)}mm`,
                                  maxWidth: "100%",
                                  height: "auto",
                                  mixBlendMode: "multiply",
                                }}
                                className="rounded-sm border border-rule bg-white p-0.5"
                              />
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Ctrl+V Diagram Zone */}
                    <div
                      tabIndex={0}
                      onPaste={async (e) => {
                        const items = e.clipboardData?.items;
                        if (!items) return;
                        const files: File[] = [];
                        for (const item of Array.from(items)) {
                          if (item.type.startsWith("image/")) {
                            const f = item.getAsFile();
                            if (f) files.push(f);
                          }
                        }
                        if (files.length > 0) {
                          e.preventDefault();
                          await attachImagesToDraft(card.localId, files);
                        }
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={async (e) => {
                        e.preventDefault();
                        if (e.dataTransfer.files?.length) {
                          await attachImagesToDraft(
                            card.localId,
                            Array.from(e.dataTransfer.files)
                          );
                        }
                      }}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-dashed border-rule-2 bg-paper px-3 py-2 text-xs text-muted hover:border-ink-2 transition-colors duration-150"
                    >
                      <span>
                        {uploadingId === card.localId
                          ? "Uploading diagram…"
                          : "Click here and press Ctrl+V or drop a diagram"}
                      </span>
                      <div className="flex items-center gap-2">
                        {card.diagrams.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft(card.localId, (d) => ({
                                ...d,
                                diagrams: [],
                              }))
                            }
                            className="text-ink-2 hover:text-[var(--color-danger)] underline underline-offset-2"
                          >
                            Clear ({card.diagrams.length})
                          </button>
                        )}
                        <label className="btn-secondary min-h-7 py-1 px-2 text-xs cursor-pointer">
                          <ImagePlus className="h-3.5 w-3.5" />
                          Question
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                attachImagesToDraft(
                                  card.localId,
                                  Array.from(e.target.files),
                                  "QUESTION"
                                );
                                e.target.value = "";
                              }
                            }}
                          />
                        </label>
                        <label className="btn-secondary min-h-7 py-1 px-2 text-xs cursor-pointer">
                          <ImagePlus className="h-3.5 w-3.5" />
                          Answer key
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              if (e.target.files?.length) {
                                attachImagesToDraft(
                                  card.localId,
                                  Array.from(e.target.files),
                                  "EXPLANATION"
                                );
                                e.target.value = "";
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {/* Inline Diagram Resize Controls */}
                    {card.diagrams.length > 0 && (
                      <div className="space-y-2 rounded border border-rule bg-paper px-3 py-2 text-xs">
                        {card.diagrams.map((diag, dIdx) => {
                          const isExpDiag = diag.target === "EXPLANATION";
                          const maxMm = isExpDiag ? 82 : 180;
                          const presets = isExpDiag
                            ? [35, 55, 70, 82]
                            : [45, 75, 110, 150];
                          return (
                            <div
                              key={diag.id}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <span className="font-medium text-ink shrink-0 tabular-nums">
                                {isExpDiag ? "Answer" : "Question"} #{dIdx + 1}:
                              </span>
                              <input
                                type="range"
                                min={15}
                                max={maxMm}
                                value={Math.min(diag.widthMm, maxMm)}
                                onChange={(e) =>
                                  updateDraft(card.localId, (d) => ({
                                    ...d,
                                    diagrams: d.diagrams.map((item) =>
                                      item.id === diag.id
                                        ? {
                                          ...item,
                                          widthMm: Number(e.target.value),
                                        }
                                        : item
                                    ),
                                  }))
                                }
                                className="flex-1 min-w-[90px] accent-[var(--color-accent)]"
                              />
                              <span className="text-muted tabular-nums w-12 text-right">
                                {diag.widthMm} mm
                              </span>
                              <div className="flex items-center gap-1">
                                {presets.map((presetMm) => (
                                  <button
                                    key={presetMm}
                                    type="button"
                                    onClick={() =>
                                      updateDraft(card.localId, (d) => ({
                                        ...d,
                                        diagrams: d.diagrams.map((item) =>
                                          item.id === diag.id
                                            ? { ...item, widthMm: presetMm }
                                            : item
                                        ),
                                      }))
                                    }
                                    className={`rounded border px-1.5 py-0.5 text-[11px] tabular-nums transition-colors duration-150 ${diag.widthMm === presetMm
                                        ? "border-ink bg-ink text-surface"
                                        : "border-rule bg-surface text-ink-2 hover:border-ink-2"
                                      }`}
                                  >
                                    {presetMm}
                                  </button>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
