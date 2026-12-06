"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Trash2 } from "lucide-react";
import type { PaperType } from "@/lib/types";
import { PAPER_TYPE_LABELS } from "@/lib/topics";

export interface PaperListItem {
  id: string;
  title: string;
  batch: string;
  paperType: PaperType;
  questionCount: number;
  hardCount: number;
  veryHardCount: number;
  explanationCount: number;
}

export function PapersListClient({
  initialPapers,
}: {
  initialPapers: PaperListItem[];
}) {
  const router = useRouter();
  const [papers, setPapers] = useState<PaperListItem[]>(initialPapers);
  const [batchFilter, setBatchFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const batches = Array.from(new Set(papers.map((p) => p.batch))).sort(
    (a, b) => b.localeCompare(a)
  );

  const visible =
    batchFilter === "ALL"
      ? papers
      : papers.filter((p) => p.batch === batchFilter);

  const handleDuplicate = async (item: PaperListItem) => {
    const targetBatch = window.prompt(
      "Enter target batch for the duplicated paper (for example 2028):",
      String(Number(item.batch) + 1 || "2028")
    );
    if (!targetBatch) return;

    setBusyId(item.id);
    try {
      const fullRes = await fetch(`/api/papers/${item.id}`);
      const fullData = await fullRes.json();
      if (!fullRes.ok || !fullData.paper) return;

      const paper = fullData.paper;
      const newTitle = `${targetBatch.trim()} ${paper.title.replace(/^\d{4}\s*/, "")} (Copy)`;
      const res = await fetch("/api/papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          batch: targetBatch.trim(),
          paperType: paper.paperType,
          headerConfig: { ...paper.headerConfig, batch: targetBatch.trim() },
          layoutConfig: paper.layoutConfig,
          questions: paper.questions.map(
            (pq: {
              questionId: string;
              manualBreakBefore: string;
              optionOrder: number[] | null;
            }) => ({
              questionId: pq.questionId,
              manualBreakBefore: pq.manualBreakBefore,
              optionOrder: pq.optionOrder,
            })
          ),
        }),
      });
      const data = await res.json();
      if (res.ok && data.paper?.id) {
        router.push(`/papers/${data.paper.id}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (
      !window.confirm(
        `Delete paper "${title}"? Questions remain in the question pool.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/papers/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPapers((prev) => prev.filter((p) => p.id !== id));
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-rule">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
            Papers ({visible.length})
          </h1>
          <p className="text-sm text-muted">
            Compose exam papers across batches, clone sets for upcoming cohorts,
            and open A4 print or answer key views.
          </p>
        </div>

        <Link href="/papers/new" className="btn-primary">
          New paper
        </Link>
      </div>

      {batches.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBatchFilter("ALL")}
            className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
              batchFilter === "ALL"
                ? "border-ink bg-ink text-surface"
                : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
            }`}
          >
            All batches ({papers.length})
          </button>
          {batches.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBatchFilter(b)}
              className={`rounded border px-3 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors duration-150 ${
                batchFilter === b
                  ? "border-ink bg-ink text-surface"
                  : "border-rule-2 bg-surface text-ink-2 hover:bg-paper-2"
              }`}
            >
              Batch {b} ({papers.filter((p) => p.batch === b).length})
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="well p-10 text-center space-y-3">
          <p className="text-sm font-medium text-ink">No papers saved yet.</p>
          <Link href="/papers/new" className="btn-primary">
            Compose first paper
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-ink">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-rule text-xs font-medium text-muted">
                <th className="py-2.5 pr-4 whitespace-nowrap font-medium">
                  Title
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap font-medium">
                  Batch
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap font-medium">
                  Format
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap font-medium text-right">
                  Questions
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap font-medium text-right">
                  Hard / V. hard
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap font-medium text-right">
                  Explanations
                </th>
                <th className="py-2.5 pl-3 whitespace-nowrap font-medium text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule text-sm bg-surface">
              {visible.map((p) => (
                <tr
                  key={p.id}
                  className="hover:bg-paper-2/50 transition-colors duration-150"
                >
                  <td className="py-3.5 pr-4 font-medium text-ink">
                    <Link
                      href={`/papers/${p.id}`}
                      className="hover:text-accent hover:underline underline-offset-4"
                    >
                      {p.title}
                    </Link>
                  </td>
                  <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-ink-2">
                    {p.batch}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-muted whitespace-nowrap">
                    {PAPER_TYPE_LABELS[p.paperType] || p.paperType}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-right text-ink">
                    {p.questionCount}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-right text-muted">
                    {p.hardCount} / {p.veryHardCount}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-right text-muted">
                    {p.explanationCount}
                  </td>
                  <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3 text-xs font-medium">
                      <Link
                        href={`/papers/${p.id}`}
                        className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 hover:decoration-ink"
                      >
                        Edit
                      </Link>
                      <Link
                        href={`/papers/${p.id}/print`}
                        className="text-accent underline underline-offset-4 decoration-1 hover:decoration-2"
                      >
                        Print paper
                      </Link>
                      <Link
                        href={`/papers/${p.id}/answers`}
                        className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 hover:decoration-ink"
                      >
                        Answer key
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => handleDuplicate(p)}
                        title="Clone paper for another batch"
                        aria-label={`Clone ${p.title}`}
                        className="btn-ghost px-1.5 min-h-7"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id, p.title)}
                        title="Delete paper"
                        aria-label={`Delete ${p.title}`}
                        className="btn-ghost px-1.5 min-h-7 hover:text-[var(--color-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
