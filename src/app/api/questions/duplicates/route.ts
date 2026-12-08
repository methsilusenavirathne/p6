import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { normalizeOptions } from "@/lib/types";
import {
  compareFingerprints,
  createQuestionFingerprint,
  DUPLICATE_THRESHOLD,
  type DuplicateMatch,
} from "@/lib/similarity";

interface CheckItem {
  key: string;
  bodyText: string;
  options?: Array<{ text?: string }> | null;
  excludeId?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawItems: CheckItem[] = Array.isArray(body?.items)
      ? body.items
      : typeof body?.bodyText === "string"
        ? [
            {
              key: "single",
              bodyText: body.bodyText,
              options: body.options,
              excludeId: body.excludeId,
            },
          ]
        : [];

    if (rawItems.length === 0) {
      return NextResponse.json({ results: {} });
    }

    const prisma = await getPrisma();
    const existing = await prisma.question.findMany({
      select: {
        id: true,
        type: true,
        topic: true,
        bodyText: true,
        optionsJson: true,
        paperItems: {
          select: {
            paper: {
              select: { id: true, title: true, batch: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const existingIndexed = existing.map((q) => {
      const opts = normalizeOptions(q.optionsJson);
      const optsText = opts ? opts.map((o) => o.text).join(" ") : "";
      return {
        q,
        fp: createQuestionFingerprint(q.bodyText, optsText),
      };
    });

    const results: Record<string, DuplicateMatch[]> = {};

    for (const item of rawItems) {
      const text = (item.bodyText || "").trim();
      if (text.length < 15) {
        results[item.key] = [];
        continue;
      }

      const optsText = Array.isArray(item.options)
        ? item.options.map((o) => o?.text || "").join(" ")
        : "";
      const candidateFp = createQuestionFingerprint(text, optsText);

      const matches: DuplicateMatch[] = [];
      for (const entry of existingIndexed) {
        if (item.excludeId && entry.q.id === item.excludeId) continue;
        const { score, sameValues } = compareFingerprints(candidateFp, entry.fp);
        if (score >= DUPLICATE_THRESHOLD) {
          matches.push({
            id: entry.q.id,
            bodyText: entry.q.bodyText,
            topic: entry.q.topic,
            type: entry.q.type,
            score,
            sameValues,
            usages: entry.q.paperItems.map((pi) => ({
              paperId: pi.paper.id,
              paperTitle: pi.paper.title,
              batch: pi.paper.batch,
            })),
          });
        }
      }

      matches.sort((a, b) => b.score - a.score);
      results[item.key] = matches.slice(0, 3);
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("POST /api/questions/duplicates failed:", error);
    return NextResponse.json(
      { error: "Failed to check for duplicate questions." },
      { status: 500 }
    );
  }
}
