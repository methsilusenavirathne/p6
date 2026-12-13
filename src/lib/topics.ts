/**
 * Official 11 Sri Lankan G.C.E. A/L Physics syllabus units.
 */
export const PHYSICS_TOPICS: string[] = [
  "මිනුම්",
  "යාන්ත්‍ර විද්‍යාව",
  "දෝලන හා තරංග",
  "තාප භෞතික විද්‍යාව",
  "ගුරුත්වාකර්ෂණ ක්ෂේත්‍ර",
  "විද්‍යුත් ක්ෂේත්‍ර",
  "චුම්බක ක්ෂේත්‍ර",
  "ධාරා විද්‍යුතය",
  "ඉලෙක්ට්‍රොනික විද්‍යාව",
  "පදාර්ථයේ යාන්ත්‍රික ගුණ",
  "පදාර්ථය හා විකිරණ",
];

/**
 * Strips Zero-Width Joiners / Non-Joiners and normalizes Unicode NFC so
 * Sinhala strings with minor encoding differences compare reliably.
 */
export function normalizeSinhalaSearch(raw: string): string {
  return (raw || "")
    .normalize("NFC")
    .replace(/[\u200c\u200d]/g, "")
    .toLowerCase()
    .trim();
}

const TOPIC_ALIAS_RULES: Array<{ keywords: string[]; canonical: string }> = [
  { keywords: ["මිනුම්"], canonical: "මිනුම්" },
  {
    keywords: [
      "යාන්ත්‍ර",
      "යාන්ත්ර",
      "චලිතය",
      "බලය",
      "කාර්යය",
      "ශක්තිය",
      "භ්‍රමණ",
      "භ්රමණ",
      "ද්‍රවස්ථිති",
      "ද්රවස්ථිති",
      "ද්‍රවගතික",
      "ද්රවගතික",
    ],
    canonical: "යාන්ත්‍ර විද්‍යාව",
  },
  {
    keywords: ["දෝලන", "තරංග", "ආලෝකය", "ප්‍රකාශ", "ප්රකාශ"],
    canonical: "දෝලන හා තරංග",
  },
  { keywords: ["තාප"], canonical: "තාප භෞතික විද්‍යාව" },
  { keywords: ["ගුරුත්ව"], canonical: "ගුරුත්වාකර්ෂණ ක්ෂේත්‍ර" },
  { keywords: ["ස්ථිති විද්‍යුත්", "ස්ථිති විද්යුත්", "විද්‍යුත් ක්ෂේත්", "විද්යුත් ක්ෂේත්"], canonical: "විද්‍යුත් ක්ෂේත්‍ර" },
  { keywords: ["චුම්බක", "චුම්භක"], canonical: "චුම්බක ක්ෂේත්‍ර" },
  { keywords: ["ධාරා විද්‍යුත", "ධාරා විද්යුත"], canonical: "ධාරා විද්‍යුතය" },
  { keywords: ["ඉලෙක්ට්‍රොනික", "ඉලෙක්ට්රොනික"], canonical: "ඉලෙක්ට්‍රොනික විද්‍යාව" },
  { keywords: ["පදාර්ථයේ යාන්ත්", "පදාර්ථයේ ගුණ", "පෘෂ්ඨික ආතති", "දුස්ස්‍රාවීතා", "ප්‍රත්‍යාස්ථ"], canonical: "පදාර්ථයේ යාන්ත්‍රික ගුණ" },
  { keywords: ["විකිරණ", "පදාර්ථය හා විකිරණ"], canonical: "පදාර්ථය හා විකිරණ" },
];

/**
 * Maps variant/sub-unit Sinhala topic labels (e.g. "තාපය", "චුම්භක ක්ෂේත්‍ර",
 * "ස්ථිති විද්‍යුත් ක්ෂේත්‍ර") to their clean canonical A/L Physics unit so
 * the filter dropdown stays free of duplicate or fragmented categories.
 */
export function canonicalizePhysicsTopic(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const norm = normalizeSinhalaSearch(trimmed);

  // Check Mechanical Properties of Matter before generic Mechanics
  if (
    norm.includes(normalizeSinhalaSearch("පදාර්ථයේ")) &&
    (norm.includes(normalizeSinhalaSearch("යාන්ත්")) ||
      norm.includes(normalizeSinhalaSearch("ගුණ")))
  ) {
    return "පදාර්ථයේ යාන්ත්‍රික ගුණ";
  }

  for (const rule of TOPIC_ALIAS_RULES) {
    if (
      rule.keywords.some((kw) => norm.includes(normalizeSinhalaSearch(kw)))
    ) {
      return rule.canonical;
    }
  }
  return trimmed;
}

/**
 * Builds the clean sorted list of unique canonical topics present in the bank.
 */
export function collectCleanTopics(rawTopics: string[]): string[] {
  const set = new Set<string>();
  for (const t of rawTopics) {
    const canon = canonicalizePhysicsTopic(t);
    if (canon) set.add(canon);
  }
  // Keep official syllabus order first, then any custom topics alphabetically
  const ordered: string[] = [];
  for (const official of PHYSICS_TOPICS) {
    if (set.has(official)) {
      ordered.push(official);
      set.delete(official);
    }
  }
  const rest = Array.from(set).sort((a, b) => a.localeCompare(b));
  return [...ordered, ...rest];
}

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  MCQ: "MCQ",
  STRUCTURED_ESSAY: "Structured Essay",
  ESSAY: "Essay",
};

export const QUESTION_TYPE_SHORT: Record<string, string> = {
  MCQ: "MCQ",
  STRUCTURED_ESSAY: "Structured",
  ESSAY: "Essay",
};

export const DIFFICULTY_LABELS: Record<string, string> = {
  STANDARD: "Standard",
  HARD: "Hard",
  VERY_HARD: "Very hard",
};

export const PAPER_TYPE_LABELS: Record<string, string> = {
  MCQ: "MCQ paper",
  ESSAY_COMBINED: "Structured and essay",
  MIXED: "Mixed paper",
};
