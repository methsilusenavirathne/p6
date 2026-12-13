import { getPrisma } from "@/lib/prisma";
import { serializeQuestion } from "@/lib/serializers";
import { collectCleanTopics } from "@/lib/topics";
import { QuestionPoolClient } from "@/components/QuestionPoolClient";

export const dynamic = "force-dynamic";

export default async function QuestionPoolPage() {
  const prisma = await getPrisma();
  const [rows, batchesRaw] = await Promise.all([
    prisma.question.findMany({
      include: {
        paperItems: {
          include: {
            paper: { select: { id: true, title: true, batch: true } },
          },
          orderBy: { paper: { createdAt: "desc" } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.paper.findMany({
      select: { batch: true },
      orderBy: { batch: "desc" },
    }),
  ]);

  const cleanTopics = collectCleanTopics(rows.map((r) => r.topic));
  const uniqueBatches = Array.from(
    new Set(batchesRaw.map((b) => b.batch).filter(Boolean))
  );

  return (
    <QuestionPoolClient
      initialQuestions={rows.map(serializeQuestion)}
      initialTopics={cleanTopics}
      initialBatches={uniqueBatches}
    />
  );
}
