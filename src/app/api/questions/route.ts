import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { serializeQuestion } from "@/lib/serializers";
import type { Difficulty, Prisma, QuestionType } from "@prisma/client";

const VALID_TYPES = new Set(["MCQ", "STRUCTURED_ESSAY", "ESSAY"]);
const VALID_DIFFICULTIES = new Set(["STANDARD", "HARD", "VERY_HARD"]);

export async function GET(request: NextRequest) {
  try {
    const prisma = await getPrisma();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const difficulty = searchParams.get("difficulty");
    const topic = searchParams.get("topic");
    const search = searchParams.get("search")?.trim();
    const usageStatus = searchParams.get("usageStatus"); // "all" | "unused" | "used"
    const usedInBatch = searchParams.get("usedInBatch")?.trim();
    const notUsedInBatch = searchParams.get("notUsedInBatch")?.trim();

    const where: Prisma.QuestionWhereInput = {};

    if (type && VALID_TYPES.has(type)) {
      where.type = type as QuestionType;
    }

    if (difficulty && VALID_DIFFICULTIES.has(difficulty)) {
      where.difficulty = difficulty as Difficulty;
    }

    if (topic && topic !== "ALL") {
      where.topic = { contains: topic };
    }

    if (search) {
      where.OR = [
        { bodyText: { contains: search } },
        { topic: { contains: search } },
        { explanation: { contains: search } },
        { answerKey: { contains: search } },
      ];
    }

    if (usageStatus === "unused") {
      where.paperItems = { none: {} };
    } else if (usageStatus === "used") {
      where.paperItems = { some: {} };
    }

    if (usedInBatch) {
      where.paperItems = {
        some: {
          paper: { batch: usedInBatch },
        },
      };
    }

    if (notUsedInBatch) {
      where.paperItems = {
        none: {
          paper: { batch: notUsedInBatch },
        },
      };
    }

    const [rows, topicsRaw, batchesRaw] = await Promise.all([
      prisma.question.findMany({
        where,
        include: {
          paperItems: {
            include: {
              paper: {
                select: { id: true, title: true, batch: true },
              },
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

    return NextResponse.json({
      questions: rows.map(serializeQuestion),
      topics: topicsRaw.map((t) => t.topic).filter(Boolean).sort(),
      batches: batchesRaw.map((b) => b.batch).filter(Boolean),
    });
  } catch (error) {
    console.error("GET /api/questions failed:", error);
    return NextResponse.json(
      { error: "Failed to load questions." },
      { status: 500 }
    );
  }
}

interface QuestionPayload {
  type?: string;
  topic?: string;
  difficulty?: string;
  bodyText?: string;
  options?: unknown;
  optionColumns?: number;
  answerKey?: string;
  explanation?: string | null;
  diagrams?: unknown;
}

function buildQuestionCreateData(
  input: QuestionPayload
): Prisma.QuestionCreateInput {
  const type = VALID_TYPES.has(input.type || "")
    ? (input.type as QuestionType)
    : "MCQ";
  const difficulty = VALID_DIFFICULTIES.has(input.difficulty || "")
    ? (input.difficulty as Difficulty)
    : "STANDARD";

  const bodyText = (input.bodyText || "").trim();
  const answerKey = (input.answerKey || "").trim();

  if (!bodyText) {
    throw new Error("Question text (bodyText) is required.");
  }
  if (!answerKey) {
    throw new Error("Answer key (answerKey) is required for every question.");
  }

  const optionColumns =
    input.optionColumns === 2 ||
      input.optionColumns === 3 ||
      input.optionColumns === 5
      ? input.optionColumns
      : 1;

  return {
    type,
    topic: (input.topic || "").trim(),
    difficulty,
    bodyText,
    optionsJson:
      type === "MCQ" && Array.isArray(input.options)
        ? (input.options as Prisma.InputJsonValue)
        : undefined,
    optionColumns,
    answerKey,
    explanation: input.explanation?.trim() ? input.explanation.trim() : null,
    diagramsJson: Array.isArray(input.diagrams)
      ? (input.diagrams as Prisma.InputJsonValue)
      : [],
  };
}

export async function POST(request: NextRequest) {
  try {
    const prisma = await getPrisma();
    const body = await request.json();

    // Bulk import support: { questions: [...] }
    if (Array.isArray(body?.questions)) {
      if (body.questions.length === 0) {
        return NextResponse.json(
          { error: "No questions provided." },
          { status: 400 }
        );
      }

      const dataList = body.questions.map((item: QuestionPayload) =>
        buildQuestionCreateData(item)
      );

      const created = await prisma.$transaction(
        dataList.map((data: Prisma.QuestionCreateInput) =>
          prisma.question.create({
            data,
            include: {
              paperItems: {
                include: {
                  paper: { select: { id: true, title: true, batch: true } },
                },
              },
            },
          })
        )
      );

      return NextResponse.json(
        {
          count: created.length,
          questions: created.map(serializeQuestion),
        },
        { status: 201 }
      );
    }

    // Single question creation
    const data = buildQuestionCreateData(body as QuestionPayload);
    const created = await prisma.question.create({
      data,
      include: {
        paperItems: {
          include: {
            paper: { select: { id: true, title: true, batch: true } },
          },
        },
      },
    });

    return NextResponse.json(
      { question: serializeQuestion(created) },
      { status: 201 }
    );
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "Failed to save question.";
    console.error("POST /api/questions failed:", error);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
