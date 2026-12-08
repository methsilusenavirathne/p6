export interface DuplicateCandidateInput {
  bodyText: string;
  optionsText?: string;
}

export interface DuplicateMatch {
  id: string;
  bodyText: string;
  topic: string;
  type: string;
  score: number; // 0..100 integer percentage
  sameValues: boolean;
  usages: Array<{ paperId: string; paperTitle: string; batch: string }>;
}

/**
 * Normalizes Sinhala + LaTeX physics question text for robust similarity matching.
 * Strips LaTeX wrappers and punctuation while preserving words and numeric values.
 */
export function normalizeForSimilarity(raw: string): string {
  let s = (raw || "").normalize("NFC");

  // Convert \frac{a}{b} -> a/b
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(
      /\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,
      "$1/$2"
    );
    s = s.replace(
      /\\(?:text|mathrm|mathbf|mathit|operatorname|rm)\s*\{([^{}]*)\}/g,
      " $1 "
    );
    s = s.replace(/\\sqrt(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g, " sqrt $1 ");
  }

  // Strip LaTeX formatting commands, keeping symbol names meaningful
  s = s.replace(
    /\\(?:left|right|displaystyle|textstyle|scriptstyle|quad|qquad|begin\{[^}]*\}|end\{[^}]*\})/g,
    " "
  );
  s = s.replace(/\\[,;:! ]/g, " ");
  s = s.replace(/\\([a-zA-Z]+)/g, " $1 ");
  s = s.replace(/[$^{}]/g, " ");

  // Lowercase Latin characters and strip punctuation
  s = s.toLowerCase();
  s = s.replace(/[.,?!:;"'()[\]|~`+=*<>–—]/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

/**
 * Extracts normalized numeric tokens (integers, decimals) from text.
 */
export function extractNumericValues(raw: string): string[] {
  const norm = normalizeForSimilarity(raw);
  const matches = norm.match(/\d+(?:\.\d+)?/g);
  if (!matches) return [];
  return matches.map((n) => String(Number(n)));
}

function buildCharTrigrams(text: string): Map<string, number> {
  const compact = text.replace(/\s+/g, "");
  const map = new Map<string, number>();
  if (compact.length < 3) {
    if (compact.length > 0) map.set(compact, 1);
    return map;
  }
  for (let i = 0; i <= compact.length - 3; i++) {
    const tri = compact.slice(i, i + 3);
    map.set(tri, (map.get(tri) ?? 0) + 1);
  }
  return map;
}

function diceTrigrams(
  a: Map<string, number>,
  b: Map<string, number>
): number {
  let sizeA = 0;
  let sizeB = 0;
  let overlap = 0;
  a.forEach((v) => {
    sizeA += v;
  });
  b.forEach((v) => {
    sizeB += v;
  });
  if (sizeA === 0 || sizeB === 0) return 0;
  a.forEach((countA, key) => {
    const countB = b.get(key);
    if (countB) overlap += Math.min(countA, countB);
  });
  return (2 * overlap) / (sizeA + sizeB);
}

function buildWordSet(text: string): Set<string> {
  const words = text.split(" ").filter((w) => w.length >= 2);
  return new Set(words);
}

function jaccardSets(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  a.forEach((item) => {
    if (b.has(item)) intersection += 1;
  });
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface QuestionFingerprint {
  norm: string;
  trigrams: Map<string, number>;
  words: Set<string>;
  numbers: Set<string>;
}

export function createQuestionFingerprint(
  bodyText: string,
  optionsText = ""
): QuestionFingerprint {
  const combined = optionsText ? `${bodyText} ${optionsText}` : bodyText;
  const norm = normalizeForSimilarity(combined);
  return {
    norm,
    trigrams: buildCharTrigrams(norm),
    words: buildWordSet(norm),
    numbers: new Set(extractNumericValues(combined)),
  };
}

/**
 * Computes similarity score (0..100) between two precomputed question fingerprints.
 * Handles Sinhala inflections (via char trigrams) and physics numerical values.
 */
export function compareFingerprints(
  a: QuestionFingerprint,
  b: QuestionFingerprint
): { score: number; sameValues: boolean } {
  if (!a.norm || !b.norm) return { score: 0, sameValues: false };
  if (a.norm === b.norm) {
    return { score: 100, sameValues: a.numbers.size > 0 };
  }

  const triScore = diceTrigrams(a.trigrams, b.trigrams);
  const wordScore = jaccardSets(a.words, b.words);
  const baseTextScore = 0.65 * triScore + 0.35 * wordScore;

  const bothHaveNumbers = a.numbers.size >= 2 && b.numbers.size >= 2;
  const numOverlap = bothHaveNumbers ? jaccardSets(a.numbers, b.numbers) : 0;
  const sameValues = bothHaveNumbers && numOverlap >= 0.75;

  let final = baseTextScore;
  if (sameValues && baseTextScore >= 0.35) {
    // Same physics numerical values + similar context -> likely duplicate with minor wording edits
    final = Math.min(0.99, baseTextScore * 0.78 + numOverlap * 0.22 + 0.06);
  } else if (bothHaveNumbers && numOverlap === 0 && baseTextScore < 0.9) {
    // Same template wording but completely different numerical values -> legitimate variant
    final = baseTextScore * 0.84;
  }

  return {
    score: Math.round(final * 100),
    sameValues,
  };
}

export const DUPLICATE_THRESHOLD = 62;
