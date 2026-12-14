import type { DiagramConfig, ManualBreak, PaperQuestionDTO } from "./types";
import type { QuestionRenderData } from "@/components/QuestionRenderer";

export interface PaperSegment {
  key: string;
  questionKey: string;
  questionNumber?: number;
  reserveNumberGutter: boolean;
  manualBreakBefore: ManualBreak;
  optionOrder: number[] | null;
  question: QuestionRenderData;
}

/**
 * Splits long ESSAY / STRUCTURED_ESSAY questions into atomic, page-breakable
 * segments (paragraphs, sub-parts, wrapped-diagram sections, and trailing diagrams)
 * so tall essays never clip off the bottom of an A4 page and instead flow cleanly
 * onto the next page — while keeping MCQs completely atomic.
 */
export function buildPaperSegments(items: PaperQuestionDTO[]): PaperSegment[] {
  const segments: PaperSegment[] = [];

  items.forEach((item, idx) => {
    const q = item.question;
    const questionKey = `${item.questionId}-${idx}`;
    const qDiagrams = (q.diagrams || []).filter(
      (d) => d.target !== "EXPLANATION"
    );

    const hasTopSideDiagram = qDiagrams.some(
      (d) => d.placement === "SIDE_BY_SIDE"
    );

    // Keep MCQs (and essays with a whole-question SIDE_BY_SIDE diagram) atomic
    if (q.type === "MCQ" || hasTopSideDiagram) {
      segments.push({
        key: `${questionKey}-seg-0`,
        questionKey,
        questionNumber: idx + 1,
        reserveNumberGutter: false,
        manualBreakBefore: item.manualBreakBefore,
        optionOrder: item.optionOrder,
        question: {
          type: q.type,
          bodyText: q.bodyText,
          options: q.options,
          optionColumns: q.optionColumns,
          diagrams: qDiagrams,
        },
      });
      return;
    }

    const aboveDiagrams = qDiagrams.filter((d) => d.placement === "ABOVE_TEXT");
    const belowDiagrams = qDiagrams.filter((d) => d.placement === "BELOW_TEXT");
    const freeBoxDiagrams = qDiagrams.filter((d) => d.placement === "FREE_BOX");
    const taggedDiagrams = qDiagrams.filter(
      (d) => d.placement === "INLINE_PLACEHOLDER" || d.placement === "WRAP_TEXT"
    );

    const taggedByKey = new Map<string, DiagramConfig>();
    const unplacedSpecial: DiagramConfig[] = [];
    for (const d of taggedDiagrams) {
      const k = d.placeholderKey?.trim();
      if (k && (q.bodyText || "").includes(`[${k}]`)) {
        taggedByKey.set(k, d);
      } else {
        unplacedSpecial.push(d);
      }
    }

    // Build ordered text chunks from bodyText
    const rawSections = (q.bodyText || "").split(/\n\s*\n/);
    const chunks: Array<{ text: string; diagrams: DiagramConfig[] }> = [];

    for (const rawSection of rawSections) {
      const trimmedSec = rawSection.trim();
      if (!trimmedSec) continue;

      // Check if this section references a WRAP_TEXT or SIDE_BY_SIDE inline tag
      const secMatchedDiagrams: DiagramConfig[] = [];
      let hasFloatingOrSideTag = false;
      const tagMatches = trimmedSec.matchAll(/\[((?:EXP_)?IMG_[A-Za-z0-9_-]+)\]/g);
      for (const m of tagMatches) {
        const found = taggedByKey.get(m[1].trim());
        if (found) {
          secMatchedDiagrams.push(found);
          if (
            found.placement === "WRAP_TEXT" ||
            found.inlineStyle === "SIDE_BY_SIDE"
          ) {
            hasFloatingOrSideTag = true;
          }
        }
      }

      if (hasFloatingOrSideTag) {
        // Keep the wrapped/side-by-side section intact so the diagram stays beside its text
        chunks.push({
          text: trimmedSec,
          diagrams: secMatchedDiagrams,
        });
      } else {
        // Split regular sections line-by-line so (a), (i), (ii), (iii) can break cleanly across pages
        const lines = trimmedSec
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        for (const line of lines) {
          const lineDiagrams: DiagramConfig[] = [];
          const lineMatches = line.matchAll(/\[((?:EXP_)?IMG_[A-Za-z0-9_-]+)\]/g);
          for (const m of lineMatches) {
            const found = taggedByKey.get(m[1].trim());
            if (found) lineDiagrams.push(found);
          }
          chunks.push({ text: line, diagrams: lineDiagrams });
        }
      }
    }

    const qSegs: PaperSegment[] = [];
    const pushSeg = (bodyText: string, diagrams: DiagramConfig[]) => {
      const isFirst = qSegs.length === 0;
      qSegs.push({
        key: `${questionKey}-seg-${qSegs.length}`,
        questionKey,
        questionNumber: isFirst ? idx + 1 : undefined,
        reserveNumberGutter: !isFirst,
        manualBreakBefore: isFirst ? item.manualBreakBefore : "NONE",
        optionOrder: null,
        question: {
          type: q.type,
          bodyText,
          options: null,
          optionColumns: 1,
          diagrams,
        },
      });
    };

    // 1. ABOVE_TEXT diagrams
    for (const d of aboveDiagrams) {
      pushSeg("", [d]);
    }

    // 2. Text chunks (attach any unplaced wrap/middle diagrams to the first chunk)
    if (chunks.length > 0) {
      chunks.forEach((chunk, cIdx) => {
        const extra = cIdx === 0 ? unplacedSpecial : [];
        pushSeg(chunk.text, [...extra, ...chunk.diagrams]);
      });
    } else if (unplacedSpecial.length > 0) {
      pushSeg("", unplacedSpecial);
    }

    // 3. BELOW_TEXT & FREE_BOX diagrams
    for (const d of [...belowDiagrams, ...freeBoxDiagrams]) {
      pushSeg("", [d]);
    }

    // Fallback if empty
    if (qSegs.length === 0) {
      pushSeg(q.bodyText, qDiagrams);
    }

    segments.push(...qSegs);
  });

  return segments;
}
