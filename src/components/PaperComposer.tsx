"use client";

import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Columns,
  Download,
  Edit3,
  Eye,
  GripVertical,
  KeyRound,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import { exportPagesToPdf } from "@/lib/pdfExport";
import {
  DEFAULT_HEADER_CONFIG,
  DEFAULT_LAYOUT_CONFIG,
  type FontFamilyChoice,
  type ManualBreak,
  type PageColumnCount,
  type PaperDTO,
  type PaperHeaderConfig,
  type PaperLayoutConfig,
  type PaperQuestionDTO,
  type PaperType,
  type QuestionDTO,
  type SpacingPreset,
} from "@/lib/types";
import {
  canonicalizePhysicsTopic,
  QUESTION_TYPE_SHORT,
} from "@/lib/topics";
import { PaperDocument } from "./PaperDocument";
import { QuestionRenderer } from "./QuestionRenderer";
import { MathText } from "./MathText";
import { ScaledPaperViewport } from "./ScaledPaperViewport";

interface PaperComposerProps {
  initialPaper?: PaperDTO;
}

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function PaperComposer({ initialPaper }: PaperComposerProps) {
  const router = useRouter();
  const isEdit = Boolean(initialPaper?.id);

  const [title, setTitle] = useState(initialPaper?.title ?? "2027 Paper 01");
  const [batch, setBatch] = useState(initialPaper?.batch ?? "2027");
  const [paperType, setPaperType] = useState<PaperType>(
    initialPaper?.paperType ?? "MCQ"
  );
  const [headerConfig, setHeaderConfig] = useState<PaperHeaderConfig>(
    initialPaper?.headerConfig ?? DEFAULT_HEADER_CONFIG("2027")
  );
  const [layoutConfig, setLayoutConfig] = useState<PaperLayoutConfig>(
    initialPaper?.layoutConfig ?? DEFAULT_LAYOUT_CONFIG()
  );
  const [items, setItems] = useState<PaperQuestionDTO[]>(
    initialPaper?.questions ?? []
  );

  const [activeTab, setActiveTab] = useState<"order" | "pool" | "header">(
    initialPaper && initialPaper.questions.length > 0 ? "order" : "pool"
  );
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const deferredTitle = useDeferredValue(title);
  const deferredHeader = useDeferredValue(headerConfig);
  const deferredLayout = useDeferredValue(layoutConfig);
  const deferredItems = useDeferredValue(items);

  const [pool, setPool] = useState<QuestionDTO[]>([]);
  const [poolLoading, setPoolLoading] = useState(true);
  const [poolSearch, setPoolSearch] = useState("");
  const [poolType, setPoolType] = useState("ALL");
  const [poolDifficulty, setPoolDifficulty] = useState("ALL");
  const [poolUsage, setPoolUsage] = useState("ALL");

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewQuestion, setPreviewQuestion] = useState<QuestionDTO | null>(
    null
  );
  const [refreshingQuestionId, setRefreshingQuestionId] = useState<
    string | null
  >(null);
  const pendingEditIdRef = useRef<string | null>(null);

  const refreshQuestionById = useCallback(async (questionId: string) => {
    setRefreshingQuestionId(questionId);
    try {
      const res = await fetch(`/api/questions/${questionId}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const updated = data?.question as QuestionDTO | undefined;
      if (!updated) return;

      setPool((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setItems((prev) =>
        prev.map((it) =>
          it.questionId === updated.id ? { ...it, question: updated } : it
        )
      );
      setPreviewQuestion((prev) =>
        prev && prev.id === updated.id ? updated : prev
      );
      setSavedNotice("Synced edited question.");
      setTimeout(() => setSavedNotice(null), 2500);
    } catch {
      // Non-blocking refresh
    } finally {
      setRefreshingQuestionId(null);
    }
  }, []);

  // Automatically sync a question back into the live paper preview when returning from Studio tab
  useEffect(() => {
    const onFocus = () => {
      const editedId = pendingEditIdRef.current;
      if (editedId) {
        pendingEditIdRef.current = null;
        void refreshQuestionById(editedId);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshQuestionById]);

  const handleDownloadPdf = async () => {
    setError(null);
    setExportingPdf(true);
    setPdfProgress("Preparing…");
    try {
      await exportPagesToPdf({
        filename: `${title.trim() || "exam-paper"}.pdf`,
        container: previewContainerRef.current,
        onProgress: (cur, total) => setPdfProgress(`Page ${cur}/${total}…`),
      });
    } catch (err) {
      console.error("PDF export failed:", err);
      setError(err instanceof Error ? err.message : "Failed to generate PDF.");
    } finally {
      setExportingPdf(false);
      setPdfProgress(null);
    }
  };

  const loadPool = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPoolLoading(true);
    try {
      const params = new URLSearchParams();
      if (poolType !== "ALL") params.set("type", poolType);
      if (poolDifficulty !== "ALL") params.set("difficulty", poolDifficulty);
      if (poolSearch.trim()) params.set("search", poolSearch.trim());
      if (poolUsage === "unused") params.set("usageStatus", "unused");
      if (poolUsage === "unused_batch" && batch.trim()) {
        params.set("notUsedInBatch", batch.trim());
      }
      const res = await fetch(`/api/questions?${params.toString()}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      setPool(data.questions ?? []);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("Failed to fetch pool:", err);
    } finally {
      if (!controller.signal.aborted) {
        setPoolLoading(false);
      }
    }
  }, [poolType, poolDifficulty, poolSearch, poolUsage, batch]);

  useEffect(() => {
    const t = setTimeout(loadPool, 150);
    return () => clearTimeout(t);
  }, [loadPool]);

  const stats = useMemo(() => {
    let hard = 0;
    let veryHard = 0;
    for (const item of items) {
      if (item.question.difficulty === "HARD") hard++;
      if (item.question.difficulty === "VERY_HARD") veryHard++;
    }
    return { total: items.length, hard, veryHard };
  }, [items]);

  const selectedIds = useMemo(
    () => new Set(items.map((i) => i.questionId)),
    [items]
  );

  const addQuestionToPaper = (q: QuestionDTO) => {
    if (selectedIds.has(q.id)) return;
    const optionOrder =
      layoutConfig.shuffleOptions && q.type === "MCQ" && q.options
        ? fisherYates(q.options.map((o) => o.index))
        : null;

    setItems((prev) => [
      ...prev,
      {
        id: `temp_${q.id}_${Date.now()}`,
        paperId: initialPaper?.id ?? "",
        questionId: q.id,
        orderIndex: prev.length + 1,
        manualBreakBefore: "NONE",
        optionOrder,
        question: q,
      },
    ]);
  };

  const removeQuestionAt = (idx: number) => {
    setItems((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((item, i) => ({ ...item, orderIndex: i + 1 }))
    );
  };

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next.map((item, i) => ({ ...item, orderIndex: i + 1 }));
    });
  };

  const cycleManualBreak = (idx: number) => {
    const order: ManualBreak[] = ["NONE", "COLUMN_BREAK", "PAGE_BREAK"];
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextBreak =
          order[(order.indexOf(item.manualBreakBefore) + 1) % order.length];
        return { ...item, manualBreakBefore: nextBreak };
      })
    );
  };

  const handleShuffleQuestions = () => {
    setItems((prev) =>
      fisherYates(prev).map((item, i) => ({ ...item, orderIndex: i + 1 }))
    );
  };

  const handleToggleShuffleOptions = (enabled: boolean) => {
    setLayoutConfig((prev) => ({ ...prev, shuffleOptions: enabled }));
    if (enabled) {
      setItems((prev) =>
        prev.map((item) => {
          if (item.question.type !== "MCQ" || !item.question.options) {
            return item;
          }
          return {
            ...item,
            optionOrder: fisherYates(item.question.options.map((o) => o.index)),
          };
        })
      );
    } else {
      setItems((prev) =>
        prev.map((item) => ({
          ...item,
          optionOrder: null,
        }))
      );
    }
  };

  const handleReshuffleOptions = () => {
    setLayoutConfig((prev) => ({ ...prev, shuffleOptions: true }));
    setItems((prev) =>
      prev.map((item) => {
        if (item.question.type !== "MCQ" || !item.question.options) return item;
        return {
          ...item,
          optionOrder: fisherYates(item.question.options.map((o) => o.index)),
        };
      })
    );
  };

  const unitBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const unit =
        canonicalizePhysicsTopic(item.question.topic) || "Uncategorized";
      counts.set(unit, (counts.get(unit) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([unit, count]) => ({ unit, count }))
      .sort((a, b) => b.count - a.count || a.unit.localeCompare(b.unit));
  }, [items]);

  const handleSave = async () => {
    setError(null);
    setSavedNotice(null);
    if (!title.trim()) {
      setError("Enter a paper title before saving.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        batch: batch.trim() || "2027",
        paperType,
        headerConfig: { ...headerConfig, batch: batch.trim() || "2027" },
        layoutConfig,
        questions: items.map((item) => ({
          questionId: item.questionId,
          manualBreakBefore: item.manualBreakBefore,
          optionOrder: item.optionOrder,
        })),
      };

      const url = isEdit ? `/api/papers/${initialPaper!.id}` : "/api/papers";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save paper.");
      }

      if (!isEdit && data.paper?.id) {
        router.push(`/papers/${data.paper.id}`);
        router.refresh();
      } else {
        setSavedNotice("Paper saved.");
        loadPool();
        setTimeout(() => setSavedNotice(null), 2500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save paper.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 space-y-5">
      {/* Top Composer Toolbar */}
      <div className="pb-4 border-b border-rule space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <input
              type="text"
              aria-label="Paper title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Paper title (e.g. 2027 Paper 03)"
              className="field-input w-64 font-semibold"
            />
            <input
              type="text"
              aria-label="Batch year"
              value={batch}
              onChange={(e) => {
                setBatch(e.target.value);
                setHeaderConfig((prev) => ({ ...prev, batch: e.target.value }));
              }}
              placeholder="Batch"
              className="field-input w-24 font-mono"
            />
            <select
              aria-label="Paper layout type"
              value={paperType}
              onChange={(e) => setPaperType(e.target.value as PaperType)}
              className="field-input w-auto"
            >
              <option value="MCQ">MCQ paper (A4)</option>
              <option value="ESSAY_COMBINED">Structured and essay (A4)</option>
              <option value="MIXED">Mixed paper (A4)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded border border-rule bg-surface px-3 py-1.5 text-xs tabular-nums text-ink-2">
              Total {stats.total} | Hard {stats.hard} | Very hard{" "}
              {stats.veryHard}
            </div>

            {savedNotice && (
              <span
                role="status"
                className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium"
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
              disabled={exportingPdf || items.length === 0}
              onClick={handleDownloadPdf}
              className="btn-secondary"
            >
              <Download className="h-4 w-4" />
              {exportingPdf ? pdfProgress || "Exporting…" : "Download PDF"}
            </button>

            {isEdit && initialPaper && (
              <>
                <Link
                  href={`/papers/${initialPaper.id}/print`}
                  className="btn-secondary"
                >
                  <Printer className="h-4 w-4" />
                  Full preview
                </Link>
                <Link
                  href={`/papers/${initialPaper.id}/answers`}
                  className="btn-secondary"
                >
                  <KeyRound className="h-4 w-4" />
                  Answer key
                </Link>
              </>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="btn-primary"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save paper"}
            </button>
          </div>
        </div>

        {unitBreakdown.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-rule text-xs">
            <span className="font-medium text-muted mr-1 tabular-nums">
              By unit ({items.length}):
            </span>
            {unitBreakdown.map(({ unit, count }) => (
              <span
                key={unit}
                className="inline-flex items-center gap-1.5 rounded border border-rule bg-surface px-2 py-0.5 text-ink-2"
              >
                <span className="font-sinhala">{unit}</span>
                <span className="rounded bg-paper-2 px-1.5 py-0.2 font-semibold text-ink tabular-nums">
                  {count}
                </span>
              </span>
            ))}
          </div>
        )}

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
      </div>

      {/* Main Split: Left Composer Controls + Right Live A4 Sheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT PANEL */}
        <div className="xl:col-span-5 panel overflow-hidden">
          <div className="grid grid-cols-3 border-b border-rule bg-paper text-xs font-medium">
            {(
              [
                { id: "pool", label: "Question pool" },
                { id: "order", label: `Order (${items.length})` },
                { id: "header", label: "Header and layout" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 border-b-2 transition-colors duration-150 ${
                  activeTab === tab.id
                    ? "border-accent bg-surface text-ink font-semibold"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: Pool Picker */}
          {activeTab === "pool" && (
            <div className="p-4 space-y-3">
              <div className="space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
                  <input
                    type="text"
                    aria-label="Search pool questions"
                    value={poolSearch}
                    onChange={(e) => setPoolSearch(e.target.value)}
                    placeholder="Search pool…"
                    className="field-input pl-9"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    aria-label="Pool type filter"
                    value={poolType}
                    onChange={(e) => setPoolType(e.target.value)}
                    className="field-input text-xs min-h-8 py-1"
                  >
                    <option value="ALL">All types</option>
                    <option value="MCQ">MCQ</option>
                    <option value="STRUCTURED_ESSAY">Structured</option>
                    <option value="ESSAY">Essay</option>
                  </select>
                  <select
                    aria-label="Pool difficulty filter"
                    value={poolDifficulty}
                    onChange={(e) => setPoolDifficulty(e.target.value)}
                    className="field-input text-xs min-h-8 py-1"
                  >
                    <option value="ALL">All difficulty</option>
                    <option value="STANDARD">Standard</option>
                    <option value="HARD">Hard</option>
                    <option value="VERY_HARD">Very hard</option>
                  </select>
                  <select
                    aria-label="Pool usage filter"
                    value={poolUsage}
                    onChange={(e) => setPoolUsage(e.target.value)}
                    className="field-input text-xs min-h-8 py-1"
                  >
                    <option value="ALL">All usage</option>
                    <option value="unused_batch">Unused in {batch}</option>
                    <option value="unused">Unused ever</option>
                  </select>
                </div>
              </div>

              <div className="max-h-[64vh] overflow-y-auto divide-y divide-rule border-t border-rule">
                {poolLoading ? (
                  <div className="py-8 space-y-3 animate-pulse">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-12 rounded-sm bg-paper-2" />
                    ))}
                  </div>
                ) : pool.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted">
                    No matching questions in the pool.
                  </div>
                ) : (
                  pool.map((q) => {
                    const isAdded = selectedIds.has(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`py-3 px-2 transition-colors duration-150 text-xs space-y-1.5 ${
                          isAdded ? "bg-paper-2/60" : "hover:bg-paper/80"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-paper-2 px-1.5 py-0.5 font-medium text-ink">
                              {QUESTION_TYPE_SHORT[q.type]}
                            </span>
                            {q.topic && (
                              <span className="font-sinhala text-muted">
                                {q.topic}
                              </span>
                            )}
                            {q.difficulty === "HARD" && (
                              <span
                                className="rounded px-1.5 py-0.5 font-medium"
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
                                className="rounded px-1.5 py-0.5 font-medium"
                                style={{
                                  backgroundColor: "var(--color-danger-bg)",
                                  color: "var(--color-danger)",
                                }}
                              >
                                Very hard
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewQuestion(q)}
                              title="Preview question"
                              aria-label="Preview question"
                              className="btn-ghost px-1.5 min-h-7 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <Link
                              href={`/questions/${q.id}/edit`}
                              target="_blank"
                              onClick={() => {
                                pendingEditIdRef.current = q.id;
                              }}
                              title="Edit in studio (opens new tab and auto-syncs on return)"
                              aria-label="Edit question in studio"
                              className="btn-ghost px-1.5 min-h-7 text-xs"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                isAdded
                                  ? removeQuestionAt(
                                      items.findIndex(
                                        (i) => i.questionId === q.id
                                      )
                                    )
                                  : addQuestionToPaper(q)
                              }
                              className={`shrink-0 rounded border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                                isAdded
                                  ? "border-ink bg-ink text-surface"
                                  : "border-rule-2 bg-surface text-ink hover:border-ink"
                              }`}
                            >
                              {isAdded ? "Added" : "Add"}
                            </button>
                          </div>
                        </div>

                        <div
                          onClick={() => setPreviewQuestion(q)}
                          className="cursor-pointer font-sinhala text-ink line-clamp-2 leading-snug hover:text-accent transition-colors duration-150"
                        >
                          <MathText text={q.bodyText} />
                        </div>

                        {q.usages && q.usages.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <span className="text-muted">Used in:</span>
                            {q.usages.map((u) => (
                              <span
                                key={`${u.paperId}-${u.orderIndex}`}
                                className="rounded border border-rule bg-paper px-1.5 py-0.5 text-ink-2"
                                style={
                                  u.batch === batch
                                    ? {
                                        borderColor: "var(--color-warning-rule)",
                                        backgroundColor:
                                          "var(--color-warning-bg)",
                                        color: "var(--color-warning)",
                                      }
                                    : undefined
                                }
                              >
                                {u.paperTitle}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Paper Order, Shuffle & Manual Breaks */}
          {activeTab === "order" && (
            <div className="p-4 space-y-3">
              <div className="well p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={items.length < 2}
                    onClick={handleShuffleQuestions}
                    className="btn-secondary min-h-8 py-1 text-xs"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle questions
                  </button>
                  {layoutConfig.shuffleOptions && (
                    <button
                      type="button"
                      onClick={handleReshuffleOptions}
                      title="Generate new MCQ option orders"
                      className="btn-ghost min-h-8 py-1 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reroll options
                    </button>
                  )}
                </div>

                <label className="inline-flex items-center gap-1.5 font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(layoutConfig.shuffleOptions)}
                    onChange={(e) =>
                      handleToggleShuffleOptions(e.target.checked)
                    }
                    className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                  />
                  Shuffle MCQ options
                </label>
              </div>

              {items.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted space-y-3">
                  <p>No questions added to this paper yet.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("pool")}
                    className="btn-secondary text-xs whitespace-nowrap"
                  >
                    Browse pool
                  </button>
                </div>
              ) : (
                <div className="max-h-[60vh] overflow-y-auto divide-y divide-rule border-t border-rule">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.questionId}-${idx}`}
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverIdx(idx);
                      }}
                      onDragLeave={() => setDragOverIdx(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIdx !== null && dragIdx !== idx) {
                          moveItem(dragIdx, idx);
                        }
                        setDragIdx(null);
                        setDragOverIdx(null);
                      }}
                      className={`py-2.5 px-2 transition-colors duration-150 text-xs ${
                        dragOverIdx === idx ? "bg-accent-subtle/50" : "bg-surface"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div
                          className="mt-0.5 cursor-grab text-muted hover:text-ink"
                          title="Drag to reorder"
                        >
                          <GripVertical className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-semibold text-ink tabular-nums">
                              {String(idx + 1).padStart(2, "0")}.
                            </span>
                            <span className="rounded bg-paper-2 px-1.5 py-0.5 font-medium text-ink-2">
                              {QUESTION_TYPE_SHORT[item.question.type]}
                            </span>
                            {item.question.difficulty === "HARD" && (
                              <span
                                className="rounded px-1.5 py-0.5 font-medium"
                                style={{
                                  backgroundColor: "var(--color-warning-bg)",
                                  color: "var(--color-warning)",
                                }}
                              >
                                Hard
                              </span>
                            )}
                            {item.question.difficulty === "VERY_HARD" && (
                              <span
                                className="rounded px-1.5 py-0.5 font-medium"
                                style={{
                                  backgroundColor: "var(--color-danger-bg)",
                                  color: "var(--color-danger)",
                                }}
                              >
                                Very hard
                              </span>
                            )}
                            {item.optionOrder && (
                              <span className="text-accent font-medium">
                                Options shuffled
                              </span>
                            )}
                          </div>

                          <div
                            onClick={() => setPreviewQuestion(item.question)}
                            className="cursor-pointer font-sinhala text-ink-2 line-clamp-2 hover:text-ink transition-colors duration-150"
                          >
                            <MathText text={item.question.bodyText} />
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => cycleManualBreak(idx)}
                              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium transition-colors duration-150"
                              style={
                                item.manualBreakBefore === "PAGE_BREAK"
                                  ? {
                                      borderColor: "var(--color-danger-rule)",
                                      backgroundColor: "var(--color-danger-bg)",
                                      color: "var(--color-danger)",
                                    }
                                  : item.manualBreakBefore === "COLUMN_BREAK"
                                    ? {
                                        borderColor: "var(--color-warning-rule)",
                                        backgroundColor:
                                          "var(--color-warning-bg)",
                                        color: "var(--color-warning)",
                                      }
                                    : {
                                        borderColor: "var(--color-rule)",
                                        backgroundColor: "var(--color-paper)",
                                        color: "var(--color-muted)",
                                      }
                              }
                            >
                              <Columns className="h-3 w-3" />
                              {item.manualBreakBefore === "NONE"
                                ? "No break before"
                                : item.manualBreakBefore === "COLUMN_BREAK"
                                  ? "Column break before"
                                  : "Page break before"}
                            </button>

                            <button
                              type="button"
                              onClick={() => setPreviewQuestion(item.question)}
                              className="inline-flex items-center gap-1 rounded border border-rule bg-surface px-2 py-0.5 text-xs font-medium text-ink-2 hover:border-ink hover:text-ink transition-colors duration-150"
                            >
                              <Eye className="h-3 w-3" />
                              Preview
                            </button>

                            <Link
                              href={`/questions/${item.questionId}/edit`}
                              target="_blank"
                              onClick={() => {
                                pendingEditIdRef.current = item.questionId;
                              }}
                              className="inline-flex items-center gap-1 rounded border border-rule bg-surface px-2 py-0.5 text-xs font-medium text-ink-2 hover:border-ink hover:text-ink transition-colors duration-150"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit in studio
                            </Link>
                          </div>
                        </div>

                        <div className="flex flex-col items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveItem(idx, idx - 1)}
                            aria-label="Move question up"
                            className="btn-ghost px-1 min-h-6"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => moveItem(idx, idx + 1)}
                            aria-label="Move question down"
                            className="btn-ghost px-1 min-h-6"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeQuestionAt(idx)}
                            aria-label="Remove question from paper"
                            className="btn-ghost px-1 min-h-6 hover:text-[var(--color-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Custom Header & Global Layout */}
          {activeTab === "header" && (
            <div className="p-4 space-y-5 text-xs max-h-[70vh] overflow-y-auto">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-ink">
                  Page 1 exam header (printed on the paper)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-muted">Institute or class name</span>
                    <input
                      type="text"
                      value={headerConfig.instituteName}
                      onChange={(e) =>
                        setHeaderConfig((prev) => ({
                          ...prev,
                          instituteName: e.target.value,
                        }))
                      }
                      className="field-input font-sinhala mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-muted">Teacher or subject line</span>
                    <input
                      type="text"
                      value={headerConfig.teacherName}
                      onChange={(e) =>
                        setHeaderConfig((prev) => ({
                          ...prev,
                          teacherName: e.target.value,
                        }))
                      }
                      className="field-input font-sinhala mt-1"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-muted">Subtitle</span>
                  <input
                    type="text"
                    value={headerConfig.subtitle}
                    onChange={(e) =>
                      setHeaderConfig((prev) => ({
                        ...prev,
                        subtitle: e.target.value,
                      }))
                    }
                    className="field-input font-sinhala mt-1"
                  />
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-muted">Paper number</span>
                    <input
                      type="text"
                      value={headerConfig.paperNumber}
                      onChange={(e) =>
                        setHeaderConfig((prev) => ({
                          ...prev,
                          paperNumber: e.target.value,
                        }))
                      }
                      className="field-input mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-muted">Duration</span>
                    <input
                      type="text"
                      value={headerConfig.duration}
                      onChange={(e) =>
                        setHeaderConfig((prev) => ({
                          ...prev,
                          duration: e.target.value,
                        }))
                      }
                      className="field-input font-sinhala mt-1"
                    />
                  </label>
                  <label className="block">
                    <span className="text-muted">Date</span>
                    <input
                      type="text"
                      value={headerConfig.date}
                      placeholder="YYYY-MM-DD"
                      onChange={(e) =>
                        setHeaderConfig((prev) => ({
                          ...prev,
                          date: e.target.value,
                        }))
                      }
                      className="field-input font-mono mt-1"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-muted">
                    Instructions (supports Sinhala and $LaTeX$)
                  </span>
                  <textarea
                    rows={3}
                    value={headerConfig.instructions}
                    onChange={(e) =>
                      setHeaderConfig((prev) => ({
                        ...prev,
                        instructions: e.target.value,
                      }))
                    }
                    className="field-input font-sinhala mt-1 py-2"
                  />
                </label>
              </div>

              <div className="space-y-3 border-t border-rule pt-4">
                <h3 className="text-sm font-semibold text-ink">
                  Paper typography and layout
                </h3>

                <div>
                  <span className="block text-muted mb-1.5">Page columns</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { val: 1, label: "1 column (full width)" },
                        { val: 2, label: "2 columns" },
                      ] as Array<{ val: PageColumnCount; label: string }>
                    ).map((col) => (
                      <button
                        key={col.val}
                        type="button"
                        onClick={() =>
                          setLayoutConfig((prev) => ({
                            ...prev,
                            columnCount: col.val,
                          }))
                        }
                        className={`rounded border py-2 px-2 font-medium transition-colors duration-150 ${
                          (layoutConfig.columnCount ?? 1) === col.val
                            ? "border-ink bg-ink text-surface"
                            : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                        }`}
                      >
                        {col.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-muted mb-1.5">
                    Question spacing
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["compact", "normal", "airy"] as SpacingPreset[]).map(
                      (sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() =>
                            setLayoutConfig((prev) => ({
                              ...prev,
                              spacing: sp,
                            }))
                          }
                          className={`rounded border py-2 capitalize font-medium transition-colors duration-150 ${
                            layoutConfig.spacing === sp
                              ? "border-ink bg-ink text-surface"
                              : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                          }`}
                        >
                          {sp}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <span className="block text-muted mb-1.5">
                    Sinhala paper font
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { val: "abhaya", label: "Abhaya Libre" },
                        { val: "noto", label: "Noto Sans Sinhala" },
                      ] as Array<{ val: FontFamilyChoice; label: string }>
                    ).map((f) => (
                      <button
                        key={f.val}
                        type="button"
                        onClick={() =>
                          setLayoutConfig((prev) => ({
                            ...prev,
                            fontFamily: f.val,
                          }))
                        }
                        className={`rounded border py-2 px-2 font-medium transition-colors duration-150 ${
                          layoutConfig.fontFamily === f.val
                            ? "border-ink bg-ink text-surface"
                            : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-muted mb-1 tabular-nums">
                    <span>Base font size</span>
                    <span className="font-medium text-ink tabular-nums">
                      {layoutConfig.fontSizePt} pt
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8.5}
                    max={12.5}
                    step={0.5}
                    value={layoutConfig.fontSizePt}
                    onChange={(e) =>
                      setLayoutConfig((prev) => ({
                        ...prev,
                        fontSizePt: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[var(--color-accent)]"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-rule">
                  <label className="flex items-center gap-2 text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={layoutConfig.justifyText !== false}
                      onChange={(e) =>
                        setLayoutConfig((prev) => ({
                          ...prev,
                          justifyText: e.target.checked,
                        }))
                      }
                      className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                    />
                    <span>Justify question text (flush left and right)</span>
                  </label>
                  <label className="flex items-center gap-2 text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={layoutConfig.verticalJustify !== false}
                      onChange={(e) =>
                        setLayoutConfig((prev) => ({
                          ...prev,
                          verticalJustify: e.target.checked,
                        }))
                      }
                      className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                    />
                    <span>
                      Distribute questions evenly down each full page
                    </span>
                  </label>
                  <label className="flex items-center gap-2 text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={layoutConfig.autoOptionColumns === true}
                      onChange={(e) =>
                        setLayoutConfig((prev) => ({
                          ...prev,
                          autoOptionColumns: e.target.checked,
                        }))
                      }
                      className="rounded-sm border-rule-2 accent-[var(--color-accent)]"
                    />
                    <span>
                      Override 1-column MCQs to compact horizontal rows
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Live Multi-Page A4 Drafting Mat */}
        <div className="xl:col-span-7" ref={previewContainerRef}>
          <ScaledPaperViewport
            widthMm={210}
            defaultFit
            minZoom={45}
            maxZoom={125}
            maxHeightClass="max-h-[78vh]"
            headerLeft={
              <div className="font-medium text-ink">
                Live A4 preview{" "}
                <span className="ml-1 text-accent tabular-nums">
                  {pageCount} {pageCount === 1 ? "page" : "pages"}
                </span>
                <span className="ml-2 text-muted tabular-nums">
                  210 × 297 mm
                </span>
              </div>
            }
          >
            <PaperDocument
              title={deferredTitle}
              paperType={paperType}
              headerConfig={deferredHeader}
              layoutConfig={deferredLayout}
              items={deferredItems}
              isScreenPreview
              onPageCountChange={setPageCount}
            />
          </ScaledPaperViewport>
        </div>
      </div>

      {/* Quick Question Preview & Edit-in-Studio Modal */}
      {previewQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreviewQuestion(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-md border border-rule-2 bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper px-5 py-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded bg-paper-2 px-2 py-0.5 font-medium text-ink">
                  {QUESTION_TYPE_SHORT[previewQuestion.type] ||
                    previewQuestion.type}
                </span>
                {previewQuestion.topic && (
                  <span className="font-sinhala text-muted">
                    {previewQuestion.topic}
                  </span>
                )}
                {previewQuestion.difficulty === "HARD" && (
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
                {previewQuestion.difficulty === "VERY_HARD" && (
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
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={refreshingQuestionId === previewQuestion.id}
                  onClick={() => refreshQuestionById(previewQuestion.id)}
                  className="btn-secondary min-h-8 py-1 text-xs"
                  title="Reload latest saved layout from Studio"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      refreshingQuestionId === previewQuestion.id
                        ? "animate-spin"
                        : ""
                    }`}
                  />
                  Refresh
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.has(previewQuestion.id)) {
                      removeQuestionAt(
                        items.findIndex(
                          (i) => i.questionId === previewQuestion.id
                        )
                      );
                    } else {
                      addQuestionToPaper(previewQuestion);
                    }
                  }}
                  className="btn-secondary min-h-8 py-1 text-xs"
                >
                  {selectedIds.has(previewQuestion.id)
                    ? "Remove from paper"
                    : "Add to paper"}
                </button>

                <Link
                  href={`/questions/${previewQuestion.id}/edit`}
                  target="_blank"
                  onClick={() => {
                    pendingEditIdRef.current = previewQuestion.id;
                  }}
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

            <div className="p-5 space-y-4">
              <div className="overflow-x-auto rounded border border-rule bg-paper-2 p-4 flex justify-center">
                <div
                  className={`exam-paper-surface bg-white p-[4mm] ${
                    layoutConfig.fontFamily === "noto"
                      ? "paper-font-noto"
                      : "paper-font-abhaya"
                  }`}
                  style={{
                    width:
                      layoutConfig.columnCount === 2 ? "90mm" : "180mm",
                    fontSize: `${layoutConfig.fontSizePt}pt`,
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
                    questionNumber={
                      items.findIndex(
                        (i) => i.questionId === previewQuestion.id
                      ) >= 0
                        ? items.findIndex(
                            (i) => i.questionId === previewQuestion.id
                          ) + 1
                        : 1
                    }
                    autoOptionColumns={layoutConfig.autoOptionColumns === true}
                    isNarrowColumn={layoutConfig.columnCount === 2}
                  />
                </div>
              </div>

              <div className="well p-3.5 space-y-1.5 text-sm font-sinhala">
                <div>
                  <span className="font-sans text-xs font-medium text-muted mr-2">
                    Answer key:
                  </span>
                  <span className="font-semibold text-ink">
                    {previewQuestion.type === "MCQ" ? (
                      <span className="font-mono">
                        ({previewQuestion.answerKey})
                      </span>
                    ) : (
                      <MathText text={previewQuestion.answerKey} inline />
                    )}
                  </span>
                </div>
                {previewQuestion.explanation && (
                  <div className="pt-1.5 border-t border-rule text-ink-2 text-xs">
                    <span className="font-sans font-medium text-muted mr-1.5">
                      Explanation:
                    </span>
                    <MathText text={previewQuestion.explanation} inline />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
