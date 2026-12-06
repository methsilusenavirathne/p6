import Link from "next/link";
import { getPrisma } from "@/lib/prisma";
import { PAPER_TYPE_LABELS } from "@/lib/topics";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const prisma = await getPrisma();
  const [
    totalQuestions,
    mcqCount,
    structuredCount,
    essayCount,
    hardCount,
    veryHardCount,
    totalPapers,
    recentPapers,
  ] = await Promise.all([
    prisma.question.count(),
    prisma.question.count({ where: { type: "MCQ" } }),
    prisma.question.count({ where: { type: "STRUCTURED_ESSAY" } }),
    prisma.question.count({ where: { type: "ESSAY" } }),
    prisma.question.count({ where: { difficulty: "HARD" } }),
    prisma.question.count({ where: { difficulty: "VERY_HARD" } }),
    prisma.paper.count(),
    prisma.paper.findMany({
      take: 8,
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { questions: true } },
      },
    }),
  ]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-8">
      {/* Page Header — clean, flat, left-aligned, single primary CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-rule">
        <div className="space-y-1 max-w-[680px]">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            A/L Physics question bank and A4 paper studio
          </h1>
          <p className="text-sm text-muted">
            Manage Sinhala medium physics questions with LaTeX and millimeter
            accurate diagrams, then print aligned exam papers and marking
            schemes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/import" className="btn-secondary">
            Quick import
          </Link>
          <Link href="/questions/new" className="btn-secondary">
            New question
          </Link>
          <Link href="/papers/new" className="btn-primary">
            Compose paper
          </Link>
        </div>
      </div>

      {/* Ruled Stat Strip — tabular numerals, vertical hairlines, no icon tiles */}
      <section aria-label="Bank summary">
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-b border-rule pb-6 gap-y-6">
          <div className="pr-4 sm:border-r sm:border-rule">
            <dt className="text-xs font-medium text-muted">Total questions</dt>
            <dd className="mt-1 font-mono text-3xl font-semibold tabular-nums text-ink">
              {totalQuestions}
            </dd>
            <dd className="mt-1 text-xs text-muted tabular-nums">
              {hardCount} hard, {veryHardCount} very hard
            </dd>
          </div>

          <div className="sm:px-5 sm:border-r sm:border-rule">
            <dt className="text-xs font-medium text-muted">MCQ bank</dt>
            <dd className="mt-1 font-mono text-3xl font-semibold tabular-nums text-ink">
              {mcqCount}
            </dd>
            <dd className="mt-1 text-xs text-muted">90 mm column width</dd>
          </div>

          <div className="pr-4 sm:px-5 lg:border-r lg:border-rule">
            <dt className="text-xs font-medium text-muted">Structured essay</dt>
            <dd className="mt-1 font-mono text-3xl font-semibold tabular-nums text-ink">
              {structuredCount}
            </dd>
            <dd className="mt-1 text-xs text-muted">186 mm full width</dd>
          </div>

          <div className="sm:px-5 sm:border-r sm:border-rule">
            <dt className="text-xs font-medium text-muted">Essay</dt>
            <dd className="mt-1 font-mono text-3xl font-semibold tabular-nums text-ink">
              {essayCount}
            </dd>
            <dd className="mt-1 text-xs text-muted">Part II long form</dd>
          </div>

          <div className="col-span-2 sm:col-span-1 sm:pl-5">
            <dt className="text-xs font-medium text-muted">Saved papers</dt>
            <dd className="mt-1 font-mono text-3xl font-semibold tabular-nums text-ink">
              {totalPapers}
            </dd>
            <dd className="mt-1 text-xs text-muted">Ready to print A4</dd>
          </div>
        </dl>
      </section>

      {/* Main Content: Recent Papers Ledger (Table) + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-8 space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-ink">Recent papers</h2>
            <Link
              href="/papers"
              className="text-sm font-medium text-accent underline underline-offset-4 decoration-1 hover:decoration-2"
            >
              All papers
            </Link>
          </div>

          {recentPapers.length === 0 ? (
            <div className="well p-8 text-center space-y-3">
              <p className="text-sm text-ink-2">
                No papers have been composed yet.
              </p>
              <Link href="/papers/new" className="btn-primary">
                Create first paper
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-ink">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-rule text-xs font-medium text-muted">
                    <th className="py-2.5 pr-4 whitespace-nowrap font-medium">
                      Paper title
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap font-medium">
                      Batch
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap font-medium">
                      Format
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap font-medium text-right">
                      Items
                    </th>
                    <th className="py-2.5 pl-3 whitespace-nowrap font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule text-sm">
                  {recentPapers.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-paper-2/60 transition-colors duration-150"
                    >
                      <td className="py-3 pr-4 font-medium text-ink">
                        <Link
                          href={`/papers/${p.id}`}
                          className="hover:text-accent hover:underline underline-offset-4"
                        >
                          {p.title}
                        </Link>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-ink-2">
                        {p.batch}
                      </td>
                      <td className="py-3 px-3 text-xs text-muted whitespace-nowrap">
                        {PAPER_TYPE_LABELS[p.paperType] || p.paperType}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums text-right text-ink-2">
                        {p._count.questions}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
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
                            Print
                          </Link>
                          <Link
                            href={`/papers/${p.id}/answers`}
                            className="text-ink-2 hover:text-ink underline underline-offset-4 decoration-rule-2 hover:decoration-ink"
                          >
                            Answers
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-3">
          <h2 className="text-base font-semibold text-ink">Workspace tools</h2>
          <div className="border-t border-ink divide-y divide-rule">
            <Link
              href="/import"
              className="block py-3.5 hover:bg-paper-2/60 px-2 -mx-2 rounded transition-colors duration-150"
            >
              <div className="text-sm font-medium text-ink">
                Bulk paste from Gemini
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Parse tagged Sinhala and LaTeX blocks, paste diagrams with
                Ctrl+V, and save to the pool.
              </p>
            </Link>

            <Link
              href="/questions/new"
              className="block py-3.5 hover:bg-paper-2/60 px-2 -mx-2 rounded transition-colors duration-150"
            >
              <div className="text-sm font-medium text-ink">
                Split screen question editor
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Live 1:1 millimeter preview at 90 mm or 186 mm with non breaking
                diagram placement.
              </p>
            </Link>

            <Link
              href="/questions"
              className="block py-3.5 hover:bg-paper-2/60 px-2 -mx-2 rounded transition-colors duration-150"
            >
              <div className="text-sm font-medium text-ink">
                Question pool and usage history
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Filter by unit, difficulty, or batch history to reuse questions
                without accidental duplicates.
              </p>
            </Link>

            <Link
              href="/papers/new"
              className="block py-3.5 hover:bg-paper-2/60 px-2 -mx-2 rounded transition-colors duration-150"
            >
              <div className="text-sm font-medium text-ink">
                A4 composer and answer keys
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Reorder, shuffle questions or options, insert manual breaks, and
                export aligned answer keys.
              </p>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
