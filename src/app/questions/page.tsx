import { getPrisma } from "@/lib/prisma";
import { serializeQuestion } from "@/lib/serializers";
import { QuestionPoolClient } from "@/components/QuestionPoolClient";

export const dynamic = "force-dynamic";

export default async function QuestionPoolPage() {
  const prisma = await getPrisma();
  const [rows, topicsRaw, batchesRaw] = await Promise.all([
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
    prisma.question.findMany({
      select: { topic: true },
      distinct: ["topic"],
    }),
    prisma.paper.findMany({
      select: { batch: true },
      distinct: ["batch"],
      orderBy: { batch: "desc" },
    }),
  ]);

  return (
    <QuestionPoolClient
      initialQuestions={rows.map(serializeQuestion)}
      initialTopics={topicsRaw.map((t) => t.topic).filter(Boolean).sort()}
      initialBatches={batchesRaw.map((b) => b.batch).filter(Boolean)}
    />
  );
}
