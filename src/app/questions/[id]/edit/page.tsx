import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { serializeQuestion } from "@/lib/serializers";
import { QuestionEditor } from "@/components/QuestionEditor";

export const dynamic = "force-dynamic";

export default async function EditQuestionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const prisma = await getPrisma();

  const row = await prisma.question.findUnique({
    where: { id },
    include: {
      paperItems: {
        include: {
          paper: { select: { id: true, title: true, batch: true } },
        },
      },
    },
  });

  if (!row) {
    notFound();
  }

  return <QuestionEditor initialQuestion={serializeQuestion(row)} />;
}
