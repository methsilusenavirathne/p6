import { NextRequest, NextResponse } from "next/server";
import { Prisma, type Difficulty, type QuestionType } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";
import { serializeQuestion } from "@/lib/serializers";

const VALID_TYPES = new Set(["MCQ", "STRUCTURED_ESSAY", "ESSAY"]);
const VALID_DIFFICULTIES = new Set(["STANDARD", "HARD", "VERY_HARD"]);

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const prisma = await getPrisma();
    const { id } = await context.params;
    const question = await prisma.question.findUnique({
      where: { id },
      include: {
        paperItems: {
          include: {
            paper: { select: { id: true, title: true, batch: true } },
          },
        },
      },
    });

    if (!question) {
      return NextResponse.json(
        { error: "Question not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ question: serializeQuestion(question) });
  } catch (error) {
    console.error("GET /api/questions/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to load question." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const prisma = await getPrisma();
    const { id } = await context.params;
    const body = await request.json();

    const type = VALID_TYPES.has(body.type || "")
      ? (body.type as QuestionType)
      : "MCQ";
    const difficulty = VALID_DIFFICULTIES.has(body.difficulty || "")
      ? (body.difficulty as Difficulty)
      : "STANDARD";

    const bodyText = (body.bodyText || "").trim();
    const answerKey = (body.answerKey || "").trim();

    if (!bodyText) {
      return NextResponse.json(
        { error: "Question text is required." },
        { status: 400 }
      );
    }
    if (!answerKey) {
      return NextResponse.json(
        { error: "Answer key is required." },
        { status: 400 }
      );
    }

    const optionColumns =
      body.optionColumns === 2 ||
      body.optionColumns === 3 ||
      body.optionColumns === 5
        ? body.optionColumns
        : 1;

    const updated = await prisma.question.update({
      where: { id },
      data: {
        type,
        topic: (body.topic || "").trim(),
        difficulty,
        bodyText,
        optionsJson:
          type === "MCQ" && Array.isArray(body.options)
            ? (body.options as Prisma.InputJsonValue)
            : Prisma.DbNull,
        optionColumns,
        answerKey,
        explanation: body.explanation?.trim() ? body.explanation.trim() : null,
        diagramsJson: Array.isArray(body.diagrams)
          ? (body.diagrams as Prisma.InputJsonValue)
          : [],
      },
      include: {
        paperItems: {
          include: {
            paper: { select: { id: true, title: true, batch: true } },
          },
        },
      },
    });

    return NextResponse.json({ question: serializeQuestion(updated) });
  } catch (error) {
    console.error("PUT /api/questions/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update question." },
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
    await prisma.question.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/questions/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete question." },
      { status: 500 }
    );
  }
}
