import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { serializePaper } from "@/lib/serializers";
import { PaperComposer } from "@/components/PaperComposer";

export const dynamic = "force-dynamic";

export default async function EditPaperPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const row = await prisma.paper.findUnique({
    where: { id },
    include: {
      questions: {
        include: {
          question: {
            include: {
              paperItems: {
                include: {
                  paper: { select: { id: true, title: true, batch: true } },
                },
              },
            },
          },
        },
        orderBy: { orderIndex: "asc" },
      },
    },
  });

  if (!row) {
    notFound();
  }

  return <PaperComposer initialPaper={serializePaper(row)} />;
}
