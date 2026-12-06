import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { serializePaper } from "@/lib/serializers";
import {
  DEFAULT_HEADER_CONFIG,
  DEFAULT_LAYOUT_CONFIG,
} from "@/lib/types";
import type { ManualBreak, PaperType, Prisma } from "@prisma/client";

const VALID_PAPER_TYPES = new Set(["MCQ", "ESSAY_COMBINED", "MIXED"]);
const VALID_BREAKS = new Set(["NONE", "COLUMN_BREAK", "PAGE_BREAK"]);

export async function GET(request: NextRequest) {
  try {
    const prisma = await getPrisma();
    const { searchParams } = new URL(request.url);
    const batch = searchParams.get("batch")?.trim();

    const papers = await prisma.paper.findMany({
      where: batch ? { batch } : undefined,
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
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      papers: papers.map(serializePaper),
    });
  } catch (error) {
    console.error("GET /api/papers failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch papers." },
      { status: 500 }
    );
  }
}

interface IncomingPaperItem {
  questionId: string;
  manualBreakBefore?: string;
  optionOrder?: number[] | null;
}

export async function POST(request: NextRequest) {
  try {
    const prisma = await getPrisma();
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

    const headerConfig = (body.headerConfig ??
      DEFAULT_HEADER_CONFIG(batch)) as unknown as Prisma.InputJsonValue;
    const layoutConfig = (body.layoutConfig ??
      DEFAULT_LAYOUT_CONFIG()) as unknown as Prisma.InputJsonValue;

    const items: IncomingPaperItem[] = Array.isArray(body.questions)
      ? body.questions
      : [];

    const created = await prisma.paper.create({
      data: {
        title,
        batch,
        paperType,
        headerConfigJson: headerConfig,
        layoutConfigJson: layoutConfig,
        questions: {
          create: items.map((item, idx) => ({
            questionId: item.questionId,
            orderIndex: idx + 1,
            manualBreakBefore: VALID_BREAKS.has(item.manualBreakBefore || "")
              ? (item.manualBreakBefore as ManualBreak)
              : "NONE",
            optionOrderJson: Array.isArray(item.optionOrder)
              ? (item.optionOrder as Prisma.InputJsonValue)
              : undefined,
          })),
        },
      },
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

    return NextResponse.json(
      { paper: serializePaper(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/papers failed:", error);
    return NextResponse.json(
      { error: "Failed to create paper." },
      { status: 500 }
    );
  }
}
