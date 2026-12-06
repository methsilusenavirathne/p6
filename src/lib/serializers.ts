import type {
  Paper,
  PaperQuestion,
  Question,
} from "@prisma/client";
import {
  normalizeDiagrams,
  normalizeHeaderConfig,
  normalizeLayoutConfig,
  normalizeOptionOrder,
  normalizeOptions,
  type Difficulty,
  type ManualBreak,
  type OptionColumnLayout,
  type PaperDTO,
  type PaperQuestionDTO,
  type PaperType,
  type QuestionDTO,
  type QuestionType,
  type UsageBadge,
} from "./types";

type QuestionWithUsages = Question & {
  paperItems?: Array<{
    orderIndex: number;
    paper: {
      id: string;
      title: string;
      batch: string;
    };
  }>;
};

export function serializeQuestion(q: QuestionWithUsages): QuestionDTO {
  const usages: UsageBadge[] = (q.paperItems ?? []).map((item) => ({
    paperId: item.paper.id,
    paperTitle: item.paper.title,
    batch: item.paper.batch,
    orderIndex: item.orderIndex,
  }));

  const cols =
    q.optionColumns === 2 || q.optionColumns === 3 || q.optionColumns === 5
      ? q.optionColumns
      : 1;

  return {
    id: q.id,
    type: q.type as QuestionType,
    topic: q.topic,
    difficulty: q.difficulty as Difficulty,
    bodyText: q.bodyText,
    options: normalizeOptions(q.optionsJson),
    optionColumns: cols as OptionColumnLayout,
    answerKey: q.answerKey,
    explanation: q.explanation,
    diagrams: normalizeDiagrams(q.diagramsJson),
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
    usages,
  };
}

type PaperWithQuestions = Paper & {
  questions: Array<
    PaperQuestion & {
      question: QuestionWithUsages;
    }
  >;
};

export function serializePaper(p: PaperWithQuestions): PaperDTO {
  const questions: PaperQuestionDTO[] = [...p.questions]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((pq) => ({
      id: pq.id,
      paperId: pq.paperId,
      questionId: pq.questionId,
      orderIndex: pq.orderIndex,
      manualBreakBefore: pq.manualBreakBefore as ManualBreak,
      optionOrder: normalizeOptionOrder(pq.optionOrderJson),
      question: serializeQuestion(pq.question),
    }));

  return {
    id: p.id,
    title: p.title,
    batch: p.batch,
    paperType: p.paperType as PaperType,
    headerConfig: normalizeHeaderConfig(p.headerConfigJson, p.batch),
    layoutConfig: normalizeLayoutConfig(p.layoutConfigJson),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    questions,
  };
}
