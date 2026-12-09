import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { serializePaper } from "@/lib/serializers";
import type { ManualBreak, PaperType, Prisma } from "@prisma/client";

const VALID_PAPER_TYPES = new Set(["MCQ", "ESSAY_COMBINED", "MIXED"]);
const VALID_BREAKS = new Set(["NONE", "COLUMN_BREAK", "PAGE_BREAK"]);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const prisma = await getPrisma();
    const { id } = await context.params;
    const paper = await prisma.paper.findUnique({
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

    if (!paper) {
      return NextResponse.json({ error: "Paper not found." }, { status: 404 });
    }

    return NextResponse.json({ paper: serializePaper(paper) });
  } catch (error) {
    console.error("GET /api/papers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to load paper." },
      { status: 500 }
    );
  }
}

interface IncomingPaperItem {
  questionId: string;
  manualBreakBefore?: string;
  optionOrder?: number[] | null;
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const prisma = await getPrisma();
    const { id } = await context.params;
    const body = await request.json();

    const title = (body.title || "").trim();
    const batch = (body.batch || "2027").trim();

    if (!title) {
      return NextResponse.json(
        { error: "Paper title is required." },
        { status: 400 }
      );
    }

    const paperType = VALID_PAPER_TYPES.has(body.paperType || "")
      ? (body.paperType as PaperType)
      : "MCQ";

    const items: IncomingPaperItem[] = Array.isArray(body.questions)
      ? body.questions
      : [];

    // Avoid interactive prisma.$transaction(async (tx) => ...) because
    // Cloudflare D1 (@prisma/adapter-d1) does not support interactive transactions.
    const existingPaper = await prisma.paper.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existingPaper) {
      return NextResponse.json({ error: "Paper not found." }, { status: 404 });
    }

    await prisma.paperQuestion.deleteMany({ where: { paperId: id } });

    await prisma.paper.update({
      where: { id },
      data: {
        title,
        batch,
        paperType,
        headerConfigJson: body.headerConfig as Prisma.InputJsonValue,
        layoutConfigJson: body.layoutConfig as Prisma.InputJsonValue,
      },
    });

    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      await prisma.paperQuestion.create({
        data: {
          paperId: id,
          questionId: item.questionId,
          orderIndex: idx + 1,
          manualBreakBefore: VALID_BREAKS.has(item.manualBreakBefore || "")
            ? (item.manualBreakBefore as ManualBreak)
            : "NONE",
          optionOrderJson: Array.isArray(item.optionOrder)
            ? (item.optionOrder as Prisma.InputJsonValue)
            : undefined,
        },
      });
    }

    const updated = await prisma.paper.findUniqueOrThrow({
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

    return NextResponse.json({ paper: serializePaper(updated) });
  } catch (error) {
    console.error("PUT /api/papers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update paper." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const prisma = await getPrisma();
    const { id } = await context.params;
    await prisma.paper.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/papers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete paper." },
      { status: 500 }
    );
  }
}
