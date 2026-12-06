-- Cloudflare D1 initial schema for A/L Physics Paper Studio
-- Run with: npx wrangler d1 execute p6-db --remote --file=./migrations/0001_init.sql

CREATE TABLE IF NOT EXISTS "Question" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL DEFAULT 'MCQ',
    "topic" TEXT NOT NULL DEFAULT '',
    "difficulty" TEXT NOT NULL DEFAULT 'STANDARD',
    "bodyText" TEXT NOT NULL,
    "optionsJson" JSONB,
    "optionColumns" INTEGER NOT NULL DEFAULT 1,
    "answerKey" TEXT NOT NULL,
    "explanation" TEXT,
    "diagramsJson" JSONB NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS "Paper" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "batch" TEXT NOT NULL,
    "paperType" TEXT NOT NULL DEFAULT 'MCQ',
    "headerConfigJson" JSONB NOT NULL,
    "layoutConfigJson" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS "PaperQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "paperId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "manualBreakBefore" TEXT NOT NULL DEFAULT 'NONE',
    "optionOrderJson" JSONB,
    CONSTRAINT "PaperQuestion_paperId_fkey" FOREIGN KEY ("paperId") REFERENCES "Paper" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PaperQuestion_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "Question_type_idx" ON "Question"("type");
CREATE INDEX IF NOT EXISTS "Question_difficulty_idx" ON "Question"("difficulty");
CREATE INDEX IF NOT EXISTS "Question_topic_idx" ON "Question"("topic");
CREATE INDEX IF NOT EXISTS "Paper_batch_idx" ON "Paper"("batch");
CREATE UNIQUE INDEX IF NOT EXISTS "PaperQuestion_paperId_orderIndex_key" ON "PaperQuestion"("paperId", "orderIndex");
CREATE INDEX IF NOT EXISTS "PaperQuestion_paperId_idx" ON "PaperQuestion"("paperId");
CREATE INDEX IF NOT EXISTS "PaperQuestion_questionId_idx" ON "PaperQuestion"("questionId");
