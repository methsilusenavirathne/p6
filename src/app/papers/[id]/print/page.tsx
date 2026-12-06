import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { serializePaper } from "@/lib/serializers";
import { PaperDocument } from "@/components/PaperDocument";
import { PrintToolbar } from "@/components/PrintToolbar";

export const dynamic = "force-dynamic";

export default async function PrintPaperPage({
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

  return (
    <div className="min-h-screen bg-paper-3 print:bg-white">
      <PrintToolbar paperId={paper.id} paperTitle={paper.title} mode="paper" />

      <div className="py-8 px-4 print:p-0">
        <PaperDocument
          title={paper.title}
          paperType={paper.paperType}
          headerConfig={paper.headerConfig}
          layoutConfig={paper.layoutConfig}
          items={paper.questions}
          isScreenPreview
        />
      </div>
    </div>
  );
}
