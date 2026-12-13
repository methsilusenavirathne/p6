"use client";

import React, {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  ImagePlus,
  Ruler,
  Save,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_MCQ_OPTIONS,
  type DiagramConfig,
  type Difficulty,
  type FontFamilyChoice,
  type McqOption,
  type OptionColumnLayout,
  type QuestionDTO,
  type QuestionType,
} from "@/lib/types";
import { PHYSICS_TOPICS } from "@/lib/topics";
import { inferOptionColumns } from "@/lib/optionLayout";
import type { DuplicateMatch } from "@/lib/similarity";
import { QuestionRenderer } from "./QuestionRenderer";
import { AnswerKeyItemRenderer } from "./AnswerKeyItemRenderer";
import { DiagramManager, uploadImageFile } from "./DiagramManager";
import { MathText } from "./MathText";
import { ScaledPaperViewport } from "./ScaledPaperViewport";

interface QuestionEditorProps {
  initialQuestion?: QuestionDTO;
}

const LATEX_SNIPPETS = [
  { label: "$x$", insert: "$ $" },
  { label: "a/b", insert: "$\\frac{a}{b}$" },
  { label: "m s⁻²", insert: "$\\text{ m s}^{-2}$" },
  { label: "×10ⁿ", insert: "$\\times 10^{}$" },
  { label: "√", insert: "$\\sqrt{}$" },
  { label: "°", insert: "$^\\circ$" },
  { label: "θ", insert: "$\\theta$" },
  { label: "Ω", insert: "$\\Omega$" },
];

export function QuestionEditor({ initialQuestion }: QuestionEditorProps) {
  const router = useRouter();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const explanationRef = useRef<HTMLTextAreaElement>(null);

  const [type, setType] = useState<QuestionType>(
    initialQuestion?.type ?? "MCQ"
  );
  const [topic, setTopic] = useState(initialQuestion?.topic ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(
    initialQuestion?.difficulty ?? "STANDARD"
  );
  const [bodyText, setBodyText] = useState(initialQuestion?.bodyText ?? "");
  const [options, setOptions] = useState<McqOption[]>(
    initialQuestion?.options && initialQuestion.options.length > 0
      ? initialQuestion.options
      : DEFAULT_MCQ_OPTIONS()
  );
  const [optionColumns, setOptionColumns] = useState<OptionColumnLayout>(
    initialQuestion?.optionColumns ?? 1
  );
  const initialIsMcq = (initialQuestion?.type ?? "MCQ") === "MCQ";
  const [answerKey, setAnswerKey] = useState(() => {
    if (!initialQuestion) return "";
    if (initialIsMcq) return initialQuestion.answerKey ?? "";
    const exp = initialQuestion.explanation?.trim() || "";
    const ans = initialQuestion.answerKey?.trim() || "";
    if (exp && ans && exp !== ans) return `${exp}\n\n${ans}`;
    return exp || ans;
  });
  const [explanation, setExplanation] = useState(() =>
    initialIsMcq ? (initialQuestion?.explanation ?? "") : ""
  );
  const [diagrams, setDiagrams] = useState<DiagramConfig[]>(
    initialQuestion?.diagrams ?? []
  );

  // Preview controls
  const [previewFont, setPreviewFont] = useState<FontFamilyChoice>("abhaya");
  const [previewFontSize, setPreviewFontSize] = useState(10.5);
  const [previewWidthMm, setPreviewWidthMm] = useState<186 | 90>(186);
  const [showGuides, setShowGuides] = useState(true);
  const [previewPane, setPreviewPane] = useState<"both" | "question" | "answer">(
    "both"
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [uploadingOptionIdx, setUploadingOptionIdx] = useState<number | null>(
    null
  );
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>(
    []
  );

  const isEdit = Boolean(initialQuestion?.id);
  const isMcq = type === "MCQ";

  // Debounced live duplicate check against the existing question bank
  useEffect(() => {
    const trimmed = bodyText.trim();
    if (trimmed.length < 18) {
      setDuplicateMatches([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/questions/duplicates", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            bodyText: trimmed,
            options: isMcq ? options : null,
            excludeId: initialQuestion?.id,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const found: DuplicateMatch[] = data?.results?.single ?? [];
        setDuplicateMatches(found);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }, 650);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [bodyText, options, isMcq, initialQuestion?.id]);

  // Defer live preview rendering so typing in textareas stays instantaneous
  const deferredBody = useDeferredValue(bodyText);
  const deferredOptions = useDeferredValue(options);
  const deferredDiagrams = useDeferredValue(diagrams);
  const deferredAnswer = useDeferredValue(answerKey);
  const deferredExplanation = useDeferredValue(explanation);

  const questionDiagrams = useMemo(
    () => diagrams.filter((d) => d.target !== "EXPLANATION"),
    [diagrams]
  );
  const explanationDiagrams = useMemo(
    () => diagrams.filter((d) => d.target === "EXPLANATION"),
    [diagrams]
  );

  const setQuestionDiagrams = (next: DiagramConfig[]) => {
    setDiagrams((prev) => [
      ...next.map((d) => ({ ...d, target: "QUESTION" as const })),
      ...prev.filter((d) => d.target === "EXPLANATION"),
    ]);
  };

  const setExplanationDiagrams = (next: DiagramConfig[]) => {
    setDiagrams((prev) => [
      ...prev.filter((d) => d.target !== "EXPLANATION"),
      ...next.map((d) => ({ ...d, target: "EXPLANATION" as const })),
    ]);
  };

  const insertIntoExplanation = (snippet: string) => {
    const el = explanationRef.current;
    if (!isMcq) {
      if (!el) {
        setAnswerKey((prev) => prev + snippet);
        return;
      }
      const start = el.selectionStart ?? answerKey.length;
      const end = el.selectionEnd ?? answerKey.length;
      const next = answerKey.slice(0, start) + snippet + answerKey.slice(end);
      setAnswerKey(next);
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + snippet.length;
        el.setSelectionRange(pos, pos);
      });
      return;
    }

    if (!el) {
      setExplanation((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? explanation.length;
    const end = el.selectionEnd ?? explanation.length;
    const next =
      explanation.slice(0, start) + snippet + explanation.slice(end);
    setExplanation(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const previewQuestion = useMemo(
    () => ({
      type,
      bodyText: deferredBody,
      options: isMcq ? deferredOptions : null,
      optionColumns,
      diagrams: deferredDiagrams,
    }),
    [type, deferredBody, isMcq, deferredOptions, optionColumns, deferredDiagrams]
  );

  const insertIntoBody = (snippet: string) => {
    const el = bodyRef.current;
    if (!el) {
      setBodyText((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? bodyText.length;
    const end = el.selectionEnd ?? bodyText.length;
    const next = bodyText.slice(0, start) + snippet + bodyText.slice(end);
    setBodyText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const placeWrapTagAtCursor = (key: string) => {
    const tag = `[${key}]`;
    const el = bodyRef.current;
    // Remove any existing occurrence first so the tag moves cleanly instead of duplicating
    const withoutOld = bodyText.replace(
      new RegExp(`\\[${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]\\s*`, "g"),
      ""
    );
    if (!el) {
      setBodyText(`${tag}${withoutOld}`);
      return;
    }
    const rawStart = el.selectionStart ?? 0;
    const clampedStart = Math.min(rawStart, withoutOld.length);
    const next =
      withoutOld.slice(0, clampedStart) + tag + withoutOld.slice(clampedStart);
    setBodyText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = clampedStart + tag.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const movePlaceholderInText = (
    currentText: string,
    setText: (val: string) => void,
    key: string,
    direction: "up" | "down",
    mode: "wrap" | "block" = "wrap"
  ) => {
    const tag = `[${key}]`;
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const tagRe = new RegExp(`\\[${escaped}\\]`, "g");

    if (mode === "block") {
      // Block mode: place [IMG_n] on its own line between text lines so it centers cleanly in the middle
      const rawLines = currentText.split("\n");
      let currentTagLine = rawLines.findIndex((l) => l.trim() === tag);

      if (currentTagLine === -1) {
        // Strip any inline occurrence first, then drop cleanly in the middle of the text
        const cleanedLines = rawLines.map((l) => l.replace(tagRe, ""));
        const nonEmptyCount = cleanedLines.filter((l) => l.trim().length > 0).length;
        let seen = 0;
        const midTarget = Math.max(1, Math.ceil(nonEmptyCount / 2));
        let insertIdx = cleanedLines.length;
        for (let i = 0; i < cleanedLines.length; i++) {
          if (cleanedLines[i].trim().length > 0) {
            seen++;
            if (seen === midTarget) {
              insertIdx = i + 1;
              break;
            }
          }
        }
        cleanedLines.splice(insertIdx, 0, tag);
        setText(cleanedLines.join("\n"));
        return;
      }

      // Remove current standalone tag line and re-insert one line up or down
      const withoutTag = [
        ...rawLines.slice(0, currentTagLine),
        ...rawLines.slice(currentTagLine + 1),
      ];
      let targetPos = currentTagLine;
      if (direction === "up") {
        let probe = currentTagLine - 1;
        while (probe > 0 && withoutTag[probe - 1]?.trim().length === 0) {
          probe--;
        }
        targetPos = Math.max(0, probe);
      } else {
        let probe = currentTagLine + 1;
        while (
          probe < withoutTag.length &&
          withoutTag[probe]?.trim().length === 0
        ) {
          probe++;
        }
        targetPos = Math.min(withoutTag.length, probe);
      }
      withoutTag.splice(targetPos, 0, tag);
      setText(withoutTag.join("\n"));
      return;
    }

    const lines = currentText.split("\n");
    if (lines.length === 0) return;

    const currentIdx = lines.findIndex((line) => line.includes(tag));
    if (currentIdx === -1) {
      const targetIdx = direction === "down" && lines.length > 1 ? 1 : 0;
      lines[targetIdx] = `${tag}${lines[targetIdx]}`;
      setText(lines.join("\n"));
      return;
    }

    lines[currentIdx] = lines[currentIdx].replace(tagRe, "");

    let targetIdx = currentIdx;
    const step = direction === "up" ? -1 : 1;
    let probe = currentIdx + step;
    while (probe >= 0 && probe < lines.length) {
      if (lines[probe].trim().length > 0) {
        targetIdx = probe;
        break;
      }
      probe += step;
    }

    lines[targetIdx] = `${tag}${lines[targetIdx]}`;
    setText(lines.join("\n"));
  };

  const movePlaceholderInBody = (
    key: string,
    direction: "up" | "down",
    mode: "wrap" | "block" = "wrap"
  ) => movePlaceholderInText(bodyText, setBodyText, key, direction, mode);

  const movePlaceholderInExplanation = (
    key: string,
    direction: "up" | "down",
    mode: "wrap" | "block" = "block"
  ) =>
    isMcq
      ? movePlaceholderInText(explanation, setExplanation, key, direction, mode)
      : movePlaceholderInText(answerKey, setAnswerKey, key, direction, mode);

  const updateOption = (idx: number, patch: Partial<McqOption>) => {
    setOptions((prev) =>
      prev.map((opt) => (opt.index === idx ? { ...opt, ...patch } : opt))
    );
  };

  const handleOptionImageUpload = async (idx: number, file: File) => {
    setUploadingOptionIdx(idx);
    try {
      const url = await uploadImageFile(file);
      updateOption(idx, { diagramUrl: url });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload option image."
      );
    } finally {
      setUploadingOptionIdx(null);
    }
  };

  const handleSave = async (redirectAfter = false) => {
    setError(null);
    setSavedNotice(null);

    if (!bodyText.trim()) {
      setError("Enter the question text before saving.");
      return;
    }
    if (!answerKey.trim()) {
      setError("Enter an answer key before saving.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        type,
        topic,
        difficulty,
        bodyText,
        options: isMcq ? options : null,
        optionColumns,
        answerKey,
        explanation: isMcq && explanation.trim() ? explanation : null,
        diagrams,
      };

      const url = isEdit
        ? `/api/questions/${initialQuestion!.id}`
        : "/api/questions";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save question.");
      }

      if (redirectAfter) {
        router.push("/questions");
        router.refresh();
      } else if (!isEdit && data.question?.id) {
        router.push(`/questions/${data.question.id}/edit`);
        router.refresh();
      } else {
        setSavedNotice("Question saved.");
        setTimeout(() => setSavedNotice(null), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save question.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      {/* Top Action Bar */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-rule">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            {isEdit ? "Edit question" : "New question"}
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Enter Sinhala text and LaTeX on the left. The right panel matches
            final A4 print dimensions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--color-success-bg)",
                color: "var(--color-success)",
              }}
            >
              <Check className="h-3.5 w-3.5" />
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="btn-secondary"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="btn-primary"
          >
            Save and return
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded border px-4 py-2.5 text-sm"
          style={{
            borderColor: "var(--color-danger-rule)",
            backgroundColor: "var(--color-danger-bg)",
            color: "var(--color-danger)",
          }}
        >
          {error}
        </div>
      )}

      {duplicateMatches.length > 0 && (
        <div
          role="status"
          className="mb-4 rounded border px-4 py-3 text-xs space-y-2"
          style={{
            borderColor: "var(--color-warning-rule)",
            backgroundColor: "var(--color-warning-bg)",
            color: "var(--color-warning)",
          }}
        >
          <div className="flex items-center gap-2 font-semibold text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Possible duplicate detected ({duplicateMatches.length} similar{" "}
              {duplicateMatches.length === 1 ? "question" : "questions"} already
              in pool)
            </span>
          </div>
          <div className="space-y-1.5">
            {duplicateMatches.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded border border-rule bg-surface px-3 py-2 text-ink"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded px-1.5 py-0.5 font-semibold tabular-nums"
                      style={{
                        backgroundColor: "var(--color-warning-bg)",
                        color: "var(--color-warning)",
                      }}
                    >
                      {m.score === 100 ? "Exact match" : `${m.score}% similar`}
                    </span>
                    {m.sameValues && (
                      <span className="rounded bg-paper-2 px-1.5 py-0.5 font-medium text-ink-2">
                        Same values
                      </span>
                    )}
                    {m.topic && (
                      <span className="font-sinhala text-muted">{m.topic}</span>
                    )}
                    {m.usages.map((u) => (
                      <span
                        key={`${u.paperId}-${u.batch}`}
                        className="rounded border border-rule bg-paper px-1.5 py-0.5 text-ink-2"
                      >
                        {u.paperTitle}
                      </span>
                    ))}
                  </div>
                  <div className="font-sinhala text-ink-2 line-clamp-2">
                    <MathText text={m.bodyText} />
                  </div>
                </div>
                <Link
                  href={`/questions/${m.id}/edit`}
                  target="_blank"
                  className="btn-secondary min-h-7 py-1 px-2 text-xs shrink-0"
                >
                  Open
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 50/50 Split Screen with Independent Scroll Panes on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL: Independently Scrollable Editor */}
        <div className="lg:col-span-6 panel p-5 space-y-5 lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto">
          {/* Metadata Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="q-type"
                className="block text-xs font-medium text-muted mb-1"
              >
                Question type
              </label>
              <select
                id="q-type"
                value={type}
                onChange={(e) => setType(e.target.value as QuestionType)}
                className="field-input"
              >
                <option value="MCQ">MCQ</option>
                <option value="STRUCTURED_ESSAY">Structured essay</option>
                <option value="ESSAY">Essay</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="q-topic"
                className="block text-xs font-medium text-muted mb-1"
              >
                Topic or unit
              </label>
              <input
                id="q-topic"
                type="text"
                list="physics-topics-list"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. චලිතය, විද්‍යුත් ක්ෂේත්‍ර"
                className="field-input font-sinhala"
              />
              <datalist id="physics-topics-list">
                {PHYSICS_TOPICS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <span className="block text-xs font-medium text-muted mb-1">
                Difficulty
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { val: "STANDARD", label: "Standard" },
                    { val: "HARD", label: "Hard" },
                    { val: "VERY_HARD", label: "Very hard" },
                  ] as Array<{ val: Difficulty; label: string }>
                ).map((d) => (
                  <button
                    key={d.val}
                    type="button"
                    onClick={() => setDifficulty(d.val)}
                    className={`min-h-9 rounded border text-xs font-medium transition-colors duration-150 ${difficulty === d.val
                        ? "border-ink bg-ink text-surface"
                        : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                      }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Question Body Text */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="q-body"
                className="text-xs font-medium text-muted"
              >
                Question text (Sinhala Unicode and $inline$ or $$block$$ LaTeX)
              </label>
              <div className="flex flex-wrap items-center gap-1">
                {LATEX_SNIPPETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => insertIntoBody(s.insert)}
                    className="rounded border border-rule bg-paper px-1.5 py-0.5 font-mono text-xs text-ink-2 hover:border-ink-2 hover:text-ink transition-colors duration-150"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              id="q-body"
              ref={bodyRef}
              rows={isMcq ? 5 : 8}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="ස්කන්ධය $2\text{ kg}$ වන වස්තුවක් මත $10\text{ N}$ බලයක් යෙදූ විට එහි ත්වරණය කොපමණද?"
              className="field-input font-sinhala leading-relaxed py-2"
            />
          </div>

          {/* MCQ Options */}
          {isMcq && (
            <div className="space-y-2.5 pt-4 border-t border-rule">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink">
                  MCQ choices (click the number to mark the correct answer)
                </span>
                <div className="flex items-center gap-1 text-xs">
                  <span className="text-muted mr-1">Columns</span>
                  <button
                    type="button"
                    onClick={() =>
                      setOptionColumns(
                        inferOptionColumns(options, previewWidthMm === 90)
                      )
                    }
                    title="Auto-select the most compact horizontal columns for these options"
                    className="rounded border border-rule-2 bg-paper px-2 py-1 text-xs font-medium text-ink-2 hover:border-ink hover:text-ink transition-colors duration-150"
                  >
                    Auto
                  </button>
                  {([1, 2, 3, 5] as OptionColumnLayout[]).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setOptionColumns(col)}
                      className={`rounded border px-2 py-1 font-mono text-xs font-medium transition-colors duration-150 ${optionColumns === col
                          ? "border-ink bg-ink text-surface"
                          : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                        }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {options.map((opt) => {
                  const isCorrect = answerKey.trim() === String(opt.index);
                  return (
                    <div
                      key={opt.index}
                      className="flex items-start gap-2 rounded border border-rule bg-paper p-2"
                    >
                      <button
                        type="button"
                        onClick={() => setAnswerKey(String(opt.index))}
                        aria-label={`Set option ${opt.index} as answer key`}
                        className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold transition-colors duration-150 ${isCorrect
                            ? "border-[var(--color-success)] bg-[var(--color-success)] text-white"
                            : "border-rule-2 bg-surface text-ink-2 hover:border-ink"
                          }`}
                      >
                        {opt.index}
                      </button>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) =>
                            updateOption(opt.index, { text: e.target.value })
                          }
                          onPaste={async (e) => {
                            const items = e.clipboardData?.items;
                            if (!items) return;
                            for (const item of Array.from(items)) {
                              if (item.type.startsWith("image/")) {
                                const file = item.getAsFile();
                                if (file) {
                                  e.preventDefault();
                                  await handleOptionImageUpload(
                                    opt.index,
                                    file
                                  );
                                }
                              }
                            }
                          }}
                          placeholder={`Option ${opt.index} text, LaTeX, or Ctrl+V image`}
                          className="field-input font-sinhala min-h-8 py-1"
                        />
                        {opt.diagramUrl && (
                          <div className="flex items-center gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={opt.diagramUrl}
                              alt={`Option ${opt.index} diagram`}
                              className="h-12 rounded-sm border border-rule bg-white object-contain p-0.5"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateOption(opt.index, {
                                  diagramUrl: undefined,
                                })
                              }
                              className="btn-ghost text-xs text-muted hover:text-[var(--color-danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Remove image
                            </button>
                          </div>
                        )}
                      </div>

                      <label
                        title="Attach diagram to this option"
                        className="mt-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border border-rule-2 bg-surface text-ink-2 hover:bg-paper-2 hover:text-ink transition-colors duration-150"
                      >
                        <ImagePlus className="h-4 w-4" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingOptionIdx === opt.index}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleOptionImageUpload(opt.index, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Answer Key / Marking Scheme (Mandatory) */}
          <div className="pt-4 border-t border-rule">
            <label
              htmlFor="q-answer"
              className="block text-xs font-medium text-muted mb-1.5"
            >
              {isMcq
                ? "Answer key (required)"
                : "Marking scheme / Answer key (required, supports Sinhala, $LaTeX$, and --- (01) marks)"}
            </label>
            {isMcq ? (
              <div className="grid grid-cols-5 gap-1.5">
                {["1", "2", "3", "4", "5"].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setAnswerKey(num)}
                    className={`min-h-9 rounded border font-mono text-sm font-semibold transition-colors duration-150 ${
                      answerKey.trim() === num
                        ? "border-[var(--color-success)] bg-[var(--color-success)] text-white"
                        : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                    }`}
                  >
                    ({num})
                  </button>
                ))}
              </div>
            ) : (
              <textarea
                id="q-answer"
                ref={explanationRef}
                rows={9}
                value={answerKey}
                onChange={(e) => setAnswerKey(e.target.value)}
                placeholder="(a) (i)&#10;$$l = l_0(1 + \alpha\Delta\theta) \quad \text{--- (01)}$$"
                className="field-input font-sinhala leading-relaxed py-2"
              />
            )}
          </div>

          {/* Optional Explanation (MCQ only — Essay uses unified Marking Scheme above) */}
          {isMcq && (
            <div>
              <label
                htmlFor="q-exp"
                className="block text-xs font-medium text-muted mb-1.5"
              >
                Detailed explanation (optional, included in Answer Key)
              </label>
              <textarea
                id="q-exp"
                ref={explanationRef}
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="$F = ma$ සමීකරණයට අනුව, $a = \frac{10}{2} = 5\text{ m s}^{-2}$ වේ."
                className="field-input font-sinhala py-2"
              />
            </div>
          )}

          {/* Answer Key / Explanation Diagrams */}
          <div className="pt-4 border-t border-rule space-y-2.5">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Answer key and explanation diagrams
              </h2>
              <p className="text-xs text-muted">
                Shown only in the Marking Scheme / Answer Key (not on the
                student question paper).
              </p>
            </div>
            <DiagramManager
              diagrams={explanationDiagrams}
              onChange={setExplanationDiagrams}
              isMcq={isMcq}
              target="EXPLANATION"
              maxWidthOverrideMm={82}
              onInsertPlaceholder={(key) => insertIntoExplanation(`\n[${key}]\n`)}
              onMovePlaceholder={movePlaceholderInExplanation}
            />
          </div>

          {/* Anti-Word Diagram Placement Manager (Question Paper) */}
          <div className="pt-4 border-t border-rule space-y-2.5">
            <h2 className="text-sm font-semibold text-ink">
              Question paper diagrams and placement
            </h2>
            <DiagramManager
              diagrams={questionDiagrams}
              onChange={setQuestionDiagrams}
              isMcq={isMcq}
              target="QUESTION"
              onInsertPlaceholder={(key, inline) =>
                inline ? placeWrapTagAtCursor(key) : insertIntoBody(`\n[${key}]\n`)
              }
              onMovePlaceholder={movePlaceholderInBody}
            />
          </div>
        </div>

        {/* RIGHT PANEL: Independently Scrollable 1:1 Previews */}
        <div className="lg:col-span-6 lg:max-h-[calc(100vh-148px)] lg:overflow-y-auto lg:pr-1 space-y-4">
          <div className="flex items-center justify-between gap-2 rounded border border-rule bg-paper px-3 py-1.5 text-xs">
            <span className="font-medium text-muted">Preview pane</span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "both", label: "Both" },
                  { id: "question", label: "Question" },
                  { id: "answer", label: "Answer key" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewPane(tab.id)}
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                    previewPane === tab.id
                      ? "border-ink bg-ink text-surface"
                      : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {previewPane !== "answer" && (
          <ScaledPaperViewport
            widthMm={isMcq ? previewWidthMm : 186}
            defaultFit
            minZoom={50}
            maxZoom={150}
            maxHeightClass={
              previewPane === "question" ? "max-h-[76vh]" : "max-h-[60vh]"
            }
            headerLeft={
              <div className="font-medium text-ink">
                1:1 A4 preview{" "}
                <span className="ml-1 text-accent tabular-nums">
                  {isMcq && previewWidthMm === 90
                    ? "90 mm column"
                    : "186 mm full width"}
                </span>
              </div>
            }
            toolbarControls={
              <>
                {isMcq && (
                  <select
                    aria-label="Preview column width"
                    value={previewWidthMm}
                    onChange={(e) =>
                      setPreviewWidthMm(Number(e.target.value) as 186 | 90)
                    }
                    className="field-input w-auto min-h-7 py-0.5 text-xs tabular-nums"
                  >
                    <option value={186}>186 mm (1 col)</option>
                    <option value={90}>90 mm (2 col)</option>
                  </select>
                )}

                <select
                  aria-label="Preview font family"
                  value={previewFont}
                  onChange={(e) =>
                    setPreviewFont(e.target.value as FontFamilyChoice)
                  }
                  className="field-input w-auto min-h-7 py-0.5 text-xs"
                >
                  <option value="abhaya">Abhaya Libre</option>
                  <option value="noto">Noto Sans Sinhala</option>
                </select>

                <select
                  aria-label="Preview font size"
                  value={previewFontSize}
                  onChange={(e) => setPreviewFontSize(Number(e.target.value))}
                  className="field-input w-auto min-h-7 py-0.5 text-xs tabular-nums"
                >
                  {[9, 9.5, 10, 10.5, 11, 12].map((pt) => (
                    <option key={pt} value={pt}>
                      {pt} pt
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-ink-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showGuides}
                    onChange={(e) => setShowGuides(e.target.checked)}
                    className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                  />
                  Guides
                </label>
              </>
            }
            sheetHeader={
              <div
                className="mb-1.5 flex items-center justify-between px-0.5 text-xs text-muted tabular-nums border-b border-rule-2 pb-1"
                style={{ width: isMcq ? `${previewWidthMm}mm` : "186mm" }}
              >
                <span className="inline-flex items-center gap-1">
                  <Ruler className="h-3 w-3" /> 0 mm
                </span>
                <span>
                  {isMcq && previewWidthMm === 90
                    ? "A4 2-column width"
                    : "A4 full width"}
                </span>
                <span>{isMcq ? `${previewWidthMm} mm` : "186 mm"}</span>
              </div>
            }
          >
            <div
              className={`exam-paper-surface bg-white p-[3mm] ${isMcq && previewWidthMm === 90
                  ? "a4-preview-mcq-col"
                  : "a4-preview-full-col"
                } ${previewFont === "noto"
                  ? "paper-font-noto"
                  : "paper-font-abhaya"
                }`}
              style={{
                fontSize: `${previewFontSize}pt`,
                width: isMcq ? `${previewWidthMm}mm` : "186mm",
                boxShadow: "var(--shadow-sheet)",
              }}
            >
              {deferredBody.trim() || deferredDiagrams.length > 0 ? (
                <QuestionRenderer
                  question={previewQuestion}
                  questionNumber={1}
                  showEditorGuides={showGuides}
                />
              ) : (
                <div className="py-12 text-center text-xs text-muted font-sans">
                  Type question content on the left to inspect the exact printed
                  layout.
                </div>
              )}
            </div>
          </ScaledPaperViewport>
          )}

          {/* Live 1:1 Answer Key & Marking Scheme Column Preview (87 mm) */}
          {previewPane !== "question" &&
            (deferredAnswer.trim() ||
              deferredExplanation.trim() ||
              explanationDiagrams.length > 0 ||
              previewPane === "answer") && (
              <div className="panel p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-ink">
                      Answer key live preview
                    </span>
                    <span className="text-accent tabular-nums">
                      87 mm marking column
                    </span>
                  </div>
                  {difficulty !== "STANDARD" && (
                    <span
                      className="rounded px-2 py-0.5 text-xs font-medium"
                      style={
                        difficulty === "VERY_HARD"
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
                      {difficulty === "VERY_HARD" ? "Very hard" : "Hard"}
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto rounded border border-rule bg-paper-2 p-3 flex justify-center">
                  <div
                    className={`exam-paper-surface bg-white p-[3mm] ${
                      previewFont === "noto"
                        ? "paper-font-noto"
                        : "paper-font-abhaya"
                    }`}
                    style={{
                      width: "87mm",
                      fontSize: `${Math.min(previewFontSize, 10)}pt`,
                      boxShadow: "var(--shadow-sheet)",
                    }}
                  >
                    <AnswerKeyItemRenderer
                      questionNumber={1}
                      type={type}
                      answerKey={deferredAnswer.trim() || "-"}
                      explanation={deferredExplanation}
                      diagrams={deferredDiagrams}
                      showEditorGuides={showGuides}
                    />
                  </div>
                </div>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
