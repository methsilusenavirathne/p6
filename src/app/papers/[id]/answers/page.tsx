import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { serializePaper } from "@/lib/serializers";
import { AnswerKeyWorkspace } from "@/components/AnswerKeyWorkspace";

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

  return <AnswerKeyWorkspace paper={paper} />;
}
