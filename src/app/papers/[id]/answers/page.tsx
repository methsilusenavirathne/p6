import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { serializePaper } from "@/lib/serializers";
import { resolveEffectiveAnswerKey } from "@/lib/types";
import { PaperHeaderBlock } from "@/components/PaperHeaderBlock";
import { PrintToolbar } from "@/components/PrintToolbar";
import { MathText } from "@/components/MathText";

export const dynamic = "force-dynamic";

export default async function PrintAnswersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();

  const row = await prisma.paper.findUnique({
    where: { id },
    include: {
      questions: {
        include: {
          question: true,
        },
        orderBy: { orderIndex: "asc" },
      },
    },
  });

  if (!row) {
    notFound();
  }

  const paper = serializePaper(row);

  const fontClass =
    paper.layoutConfig.fontFamily === "noto"
      ? "paper-font-noto"
      : "paper-font-abhaya";

  const mcqItems = paper.questions
    .map((pq, idx) => ({
      paperNumber: idx + 1,
      pq,
      effectiveAnswer: resolveEffectiveAnswerKey(
        pq.question.type,
        pq.question.answerKey,
        pq.optionOrder
      ),
    }))
    .filter((entry) => entry.pq.question.type === "MCQ");

  const writtenItems = paper.questions
    .map((pq, idx) => ({
      paperNumber: idx + 1,
      pq,
    }))
    .filter((entry) => entry.pq.question.type !== "MCQ");

  const explanationItems = paper.questions
    .map((pq, idx) => ({
      paperNumber: idx + 1,
      pq,
      effectiveAnswer: resolveEffectiveAnswerKey(
        pq.question.type,
        pq.question.answerKey,
        pq.optionOrder
      ),
    }))
    .filter((entry) => Boolean(entry.pq.question.explanation?.trim()));

  return (
    <div className="min-h-screen bg-paper-3 print:bg-white">
      <PrintToolbar
        paperId={paper.id}
        paperTitle={paper.title}
        mode="answers"
      />

      <div className="py-8 px-4 print:p-0">
        <div
          data-pdf-page="true"
          className={`exam-paper-surface a4-sheet-screen a4-print-root ${fontClass}`}
          style={{ fontSize: `${paper.layoutConfig.fontSizePt}pt` }}
        >
          <PaperHeaderBlock
            header={paper.headerConfig}
            title={paper.title}
            isAnswerKey
          />

          {/* SECTION A: Quick Answer Grid */}
          <section className="mb-[6mm]">
            <h2 className="text-[1.08em] font-bold border-b border-black pb-[1mm] mb-[3mm]">
              Section A: Quick Answer Key
            </h2>

            {mcqItems.length > 0 && (
              <div className="grid grid-cols-5 gap-[2mm] mb-[4mm]">
                {mcqItems.map(({ paperNumber, effectiveAnswer }) => (
                  <div
                    key={paperNumber}
                    className="answer-key-grid-item flex items-center justify-between border border-black/40 px-[2.5mm] py-[1.2mm] text-[0.95em]"
                  >
                    <span className="font-bold tabular-nums">
                      {String(paperNumber).padStart(2, "0")}.
                    </span>
                    <span className="font-bold tabular-nums">
                      ({effectiveAnswer})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {writtenItems.length > 0 && (
              <div className="space-y-[2.5mm]">
                {writtenItems.map(({ paperNumber, pq }) => (
                  <div
                    key={paperNumber}
                    className="exam-question-block border border-black/30 p-[2.5mm]"
                  >
                    <div className="flex items-start gap-[2mm]">
                      <span className="font-bold tabular-nums shrink-0">
                        {String(paperNumber).padStart(2, "0")}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <MathText text={pq.question.answerKey} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {paper.questions.length === 0 && (
              <p className="text-sm text-muted">
                No questions in this paper yet.
              </p>
            )}
          </section>

          {/* SECTION B: Detailed Explanations (Only for questions with explanations) */}
          {explanationItems.length > 0 && (
            <section>
              <h2 className="text-[1.08em] font-bold border-b border-black pb-[1mm] mb-[3.5mm]">
                Section B: Detailed Explanations
              </h2>

              <div className="divide-y divide-black/25">
                {explanationItems.map(({ paperNumber, pq, effectiveAnswer }) => (
                  <div
                    key={paperNumber}
                    className="exam-question-block py-[2.5mm]"
                  >
                    <div className="flex items-baseline gap-[2mm] mb-[1mm]">
                      <span className="font-bold tabular-nums">
                        {String(paperNumber).padStart(2, "0")}.
                      </span>
                      {pq.question.type === "MCQ" && (
                        <span className="font-semibold">
                          Answer ({effectiveAnswer})
                        </span>
                      )}
                      {pq.question.topic && (
                        <span className="text-[0.88em] text-black/70">
                          ({pq.question.topic})
                        </span>
                      )}
                    </div>

                    <div className="leading-relaxed">
                      <MathText text={pq.question.explanation || ""} />
                    </div>

                    {pq.question.diagrams.length > 0 && (
                      <div className="mt-[2mm] flex flex-wrap gap-[3mm]">
                        {pq.question.diagrams.map((d) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={d.id}
                            src={d.url}
                            alt=""
                            style={{
                              width: `${Math.min(d.widthMm, 65)}mm`,
                              height: "auto",
                              mixBlendMode: d.multiplyBlend
                                ? "multiply"
                                : "normal",
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
