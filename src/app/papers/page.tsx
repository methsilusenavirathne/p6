import { getPrisma } from "@/lib/prisma";
import type { PaperType } from "@/lib/types";
import {
  PapersListClient,
  type PaperListItem,
} from "@/components/PapersListClient";

export const dynamic = "force-dynamic";

export default async function PapersListPage() {
  const prisma = await getPrisma();
  const rows = await prisma.paper.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      batch: true,
      paperType: true,
      questions: {
        select: {
          question: {
            select: {
              difficulty: true,
              explanation: true,
            },
          },
        },
      },
    },
  });

  const initialPapers: PaperListItem[] = rows.map((p) => {
    let hardCount = 0;
    let veryHardCount = 0;
    let explanationCount = 0;
    for (const item of p.questions) {
      if (item.question.difficulty === "HARD") hardCount++;
      if (item.question.difficulty === "VERY_HARD") veryHardCount++;
      if (item.question.explanation?.trim()) explanationCount++;
    }
    return {
      id: p.id,
      title: p.title,
      batch: p.batch,
      paperType: p.paperType as PaperType,
      questionCount: p.questions.length,
      hardCount,
      veryHardCount,
      explanationCount,
    };
  });

  return <PapersListClient initialPapers={initialPapers} />;
}
