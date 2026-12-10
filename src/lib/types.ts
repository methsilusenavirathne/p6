export type QuestionType = "MCQ" | "STRUCTURED_ESSAY" | "ESSAY";
export type Difficulty = "STANDARD" | "HARD" | "VERY_HARD";
export type PaperType = "MCQ" | "ESSAY_COMBINED" | "MIXED";
export type ManualBreak = "NONE" | "COLUMN_BREAK" | "PAGE_BREAK";
export type DiagramPlacement =
  | "ABOVE_TEXT"
  | "BELOW_TEXT"
  | "SIDE_BY_SIDE"
  | "WRAP_TEXT"
  | "INLINE_PLACEHOLDER"
  | "FREE_BOX";
export type DiagramInlineStyle = "BLOCK" | "SIDE_BY_SIDE";
export type DiagramAlignment = "left" | "center" | "right";
export type DiagramTarget = "QUESTION" | "EXPLANATION";
export type SpacingPreset = "compact" | "normal" | "airy";
export type FontFamilyChoice = "abhaya" | "noto";
export type OptionColumnLayout = 1 | 2 | 3 | 5;
export type PageColumnCount = 1 | 2;

export interface McqOption {
  index: number; // 1..5
  text: string;
  diagramUrl?: string;
}

export interface DiagramConfig {
  id: string;
  url: string;
  target?: DiagramTarget;
  placement: DiagramPlacement;
  inlineStyle?: DiagramInlineStyle; // for INLINE_PLACEHOLDER: full-width block or side-by-side with that section
  placeholderKey?: string; // e.g., "IMG_1"
  alignment: DiagramAlignment;
  widthMm: number; // physical width in mm (aspect ratio locked)
  splitRatioPercent?: number; // for SIDE_BY_SIDE: e.g., 65 (65% text / 35% diagram)
  sidePosition?: "right" | "left"; // for SIDE_BY_SIDE: diagram on right or left of text
  sideVerticalAlign?: "top" | "middle" | "bottom"; // for SIDE_BY_SIDE: diagram vertical alignment
  optionsBesideDiagram?: boolean; // for SIDE_BY_SIDE: tuck MCQ options / answer line under text beside diagram
  optionsVerticalAlign?: "top" | "middle" | "bottom"; // vertical position of options in left column
  optionsTopGapMm?: number; // spacing between question text and options in left column
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  // Optional FREE_BOX coordinates (inside a fixed-height container so surrounding text never breaks)
  freeBoxHeightMm?: number;
  xMm?: number;
  yMm?: number;
  // Image cleanup for scanned/screenshotted past papers
  multiplyBlend: boolean;
  brightness: number; // default 100
  contrast: number; // default 100
}

export interface PaperHeaderConfig {
  instituteName: string;
  teacherName: string;
  subtitle: string;
  batch: string;
  paperNumber: string;
  duration: string;
  date: string;
  instructions: string;
}

export interface PaperLayoutConfig {
  spacing: SpacingPreset;
  fontFamily: FontFamilyChoice;
  fontSizePt: number;
  columnCount?: PageColumnCount;
  justifyText?: boolean;
  verticalJustify?: boolean;
  autoOptionColumns?: boolean;
  shuffleOptions?: boolean;
  answerKeyShowCover?: boolean;
  answerKeyHiddenIds?: string[];
}

export interface UsageBadge {
  paperId: string;
  paperTitle: string;
  batch: string;
  orderIndex: number;
}

export interface QuestionDTO {
  id: string;
  type: QuestionType;
  topic: string;
  difficulty: Difficulty;
  bodyText: string;
  options: McqOption[] | null;
  optionColumns: OptionColumnLayout;
  answerKey: string;
  explanation: string | null;
  diagrams: DiagramConfig[];
  createdAt: string;
  updatedAt: string;
  usages?: UsageBadge[];
}

export interface PaperQuestionDTO {
  id: string;
  paperId: string;
  questionId: string;
  orderIndex: number;
  manualBreakBefore: ManualBreak;
  optionOrder: number[] | null; // e.g. [3, 1, 5, 2, 4]
  question: QuestionDTO;
}

export interface PaperDTO {
  id: string;
  title: string;
  batch: string;
  paperType: PaperType;
  headerConfig: PaperHeaderConfig;
  layoutConfig: PaperLayoutConfig;
  createdAt: string;
  updatedAt: string;
  questions: PaperQuestionDTO[];
}

export const DEFAULT_MCQ_OPTIONS = (): McqOption[] => [
  { index: 1, text: "" },
  { index: 2, text: "" },
  { index: 3, text: "" },
  { index: 4, text: "" },
  { index: 5, text: "" },
];

export const DEFAULT_HEADER_CONFIG = (batch = "2027"): PaperHeaderConfig => ({
  instituteName: "භෞතික විද්‍යා අධ්‍යයන ආයතනය",
  teacherName: "G.C.E. A/L භෞතික විද්‍යාව",
  subtitle: "අ.පො.ස. (උසස් පෙළ) පුහුණු ප්‍රශ්න පත්‍රය",
  batch,
  paperNumber: "Paper 01",
  duration: "පැය 02",
  date: "",
  instructions:
    "සෑම ප්‍රශ්නයකටම නිවැරදි හෝ වඩාත්ම ගැළපෙන පිළිතුර තෝරන්න. භාවිතා කරන්න: $g = 10\\text{ m s}^{-2}$",
});

export const DEFAULT_LAYOUT_CONFIG = (): PaperLayoutConfig => ({
  spacing: "normal",
  fontFamily: "abhaya",
  fontSizePt: 10.5,
  columnCount: 1,
  justifyText: true,
  verticalJustify: true,
  autoOptionColumns: false,
  shuffleOptions: false,
});

export function createDefaultDiagram(
  url: string,
  index = 1,
  isMcq = true,
  target: DiagramTarget = "QUESTION"
): DiagramConfig {
  const isExplanation = target === "EXPLANATION";
  return {
    id: `diag_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    url,
    target,
    placement: "BELOW_TEXT",
    inlineStyle: "BLOCK",
    placeholderKey: isExplanation ? `EXP_IMG_${index}` : `IMG_${index}`,
    alignment: "center",
    widthMm: isExplanation ? 65 : isMcq ? 70 : 85,
    splitRatioPercent: isExplanation ? 58 : 62,
    sidePosition: "right",
    sideVerticalAlign: "top",
    optionsBesideDiagram: true,
    optionsVerticalAlign: "top",
    optionsTopGapMm: 3,
    marginTopMm: 2,
    marginBottomMm: 2,
    marginLeftMm: 0,
    marginRightMm: 0,
    freeBoxHeightMm: 45,
    xMm: 10,
    yMm: 4,
    multiplyBlend: true,
    brightness: 100,
    contrast: 105,
  };
}

export function normalizeOptions(raw: unknown): McqOption[] | null {
  if (!raw) return null;
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed)) return null;
  return parsed.map((item, idx) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    return {
      index: typeof obj.index === "number" ? obj.index : idx + 1,
      text: typeof obj.text === "string" ? obj.text : "",
      diagramUrl:
        typeof obj.diagramUrl === "string" && obj.diagramUrl.trim()
          ? obj.diagramUrl
          : undefined,
    };
  });
}

export function normalizeDiagrams(raw: unknown): DiagramConfig[] {
  if (!raw) return [];
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.map((item, idx) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    return {
      id: typeof obj.id === "string" ? obj.id : `diag_${idx + 1}`,
      url: typeof obj.url === "string" ? obj.url : "",
      target: obj.target === "EXPLANATION" ? "EXPLANATION" : "QUESTION",
      placement:
        obj.placement === "ABOVE_TEXT" ||
        obj.placement === "BELOW_TEXT" ||
        obj.placement === "SIDE_BY_SIDE" ||
        obj.placement === "WRAP_TEXT" ||
        obj.placement === "INLINE_PLACEHOLDER" ||
        obj.placement === "FREE_BOX"
          ? obj.placement
          : "BELOW_TEXT",
      inlineStyle:
        obj.inlineStyle === "SIDE_BY_SIDE" ? "SIDE_BY_SIDE" : "BLOCK",
      placeholderKey:
        typeof obj.placeholderKey === "string"
          ? obj.placeholderKey
          : `IMG_${idx + 1}`,
      alignment:
        obj.alignment === "left" ||
          obj.alignment === "center" ||
          obj.alignment === "right"
          ? obj.alignment
          : "center",
      widthMm: typeof obj.widthMm === "number" ? obj.widthMm : 55,
      splitRatioPercent:
        typeof obj.splitRatioPercent === "number" ? obj.splitRatioPercent : 62,
      sidePosition: obj.sidePosition === "left" ? "left" : "right",
      sideVerticalAlign:
        obj.sideVerticalAlign === "middle" || obj.sideVerticalAlign === "bottom"
          ? obj.sideVerticalAlign
          : "top",
      optionsBesideDiagram:
        typeof obj.optionsBesideDiagram === "boolean"
          ? obj.optionsBesideDiagram
          : true,
      optionsVerticalAlign:
        obj.optionsVerticalAlign === "middle" ||
        obj.optionsVerticalAlign === "bottom"
          ? obj.optionsVerticalAlign
          : "top",
      optionsTopGapMm:
        typeof obj.optionsTopGapMm === "number" ? obj.optionsTopGapMm : 3,
      marginTopMm: typeof obj.marginTopMm === "number" ? obj.marginTopMm : 2,
      marginBottomMm:
        typeof obj.marginBottomMm === "number" ? obj.marginBottomMm : 2,
      marginLeftMm: typeof obj.marginLeftMm === "number" ? obj.marginLeftMm : 0,
      marginRightMm:
        typeof obj.marginRightMm === "number" ? obj.marginRightMm : 0,
      freeBoxHeightMm:
        typeof obj.freeBoxHeightMm === "number" ? obj.freeBoxHeightMm : 45,
      xMm: typeof obj.xMm === "number" ? obj.xMm : 10,
      yMm: typeof obj.yMm === "number" ? obj.yMm : 4,
      multiplyBlend:
        typeof obj.multiplyBlend === "boolean" ? obj.multiplyBlend : true,
      brightness: typeof obj.brightness === "number" ? obj.brightness : 100,
      contrast: typeof obj.contrast === "number" ? obj.contrast : 100,
    };
  });
}

export function normalizeOptionOrder(raw: unknown): number[] | null {
  if (!raw) return null;
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(parsed)) return null;
  const nums = parsed.filter((n): n is number => typeof n === "number");
  return nums.length > 0 ? nums : null;
}

export function normalizeHeaderConfig(
  raw: unknown,
  batch = "2027"
): PaperHeaderConfig {
  const defaults = DEFAULT_HEADER_CONFIG(batch);
  if (!raw) return defaults;
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return defaults;
    }
  }
  if (typeof parsed !== "object" || parsed === null) return defaults;
  const obj = parsed as Record<string, unknown>;
  return {
    instituteName:
      typeof obj.instituteName === "string"
        ? obj.instituteName
        : defaults.instituteName,
    teacherName:
      typeof obj.teacherName === "string"
        ? obj.teacherName
        : defaults.teacherName,
    subtitle:
      typeof obj.subtitle === "string" ? obj.subtitle : defaults.subtitle,
    batch: typeof obj.batch === "string" ? obj.batch : batch,
    paperNumber:
      typeof obj.paperNumber === "string"
        ? obj.paperNumber
        : defaults.paperNumber,
    duration:
      typeof obj.duration === "string" ? obj.duration : defaults.duration,
    date: typeof obj.date === "string" ? obj.date : defaults.date,
    instructions:
      typeof obj.instructions === "string"
        ? obj.instructions
        : defaults.instructions,
  };
}

export function normalizeLayoutConfig(raw: unknown): PaperLayoutConfig {
  const defaults = DEFAULT_LAYOUT_CONFIG();
  if (!raw) return defaults;
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return defaults;
    }
  }
  if (typeof parsed !== "object" || parsed === null) return defaults;
  const obj = parsed as Record<string, unknown>;
  return {
    spacing:
      obj.spacing === "compact" ||
        obj.spacing === "normal" ||
        obj.spacing === "airy"
        ? obj.spacing
        : defaults.spacing,
    fontFamily:
      obj.fontFamily === "noto" || obj.fontFamily === "abhaya"
        ? obj.fontFamily
        : defaults.fontFamily,
    fontSizePt:
      typeof obj.fontSizePt === "number" &&
        obj.fontSizePt >= 7 &&
        obj.fontSizePt <= 16
        ? obj.fontSizePt
        : defaults.fontSizePt,
    columnCount: obj.columnCount === 2 ? 2 : 1,
    justifyText:
      typeof obj.justifyText === "boolean" ? obj.justifyText : true,
    verticalJustify:
      typeof obj.verticalJustify === "boolean" ? obj.verticalJustify : true,
    autoOptionColumns:
      typeof obj.autoOptionColumns === "boolean"
        ? obj.autoOptionColumns
        : false,
    shuffleOptions:
      typeof obj.shuffleOptions === "boolean" ? obj.shuffleOptions : false,
    answerKeyShowCover:
      typeof obj.answerKeyShowCover === "boolean"
        ? obj.answerKeyShowCover
        : undefined,
    answerKeyHiddenIds: Array.isArray(obj.answerKeyHiddenIds)
      ? obj.answerKeyHiddenIds.filter((x): x is string => typeof x === "string")
      : [],
  };
}

/**
 * Computes the effective displayed answer key for an MCQ when optionOrder is applied.
 * E.g. if original answerKey is "2" and optionOrder is [3, 1, 5, 2, 4],
 * option 2 is now at display position 4 -> returns "4".
 */
export function resolveEffectiveAnswerKey(
  type: QuestionType,
  answerKey: string,
  optionOrder?: number[] | null
): string {
  if (type !== "MCQ" || !optionOrder || optionOrder.length === 0) {
    return answerKey;
  }
  const origIdx = Number.parseInt(answerKey.trim(), 10);
  if (Number.isNaN(origIdx)) return answerKey;
  const newPos = optionOrder.indexOf(origIdx);
  return newPos >= 0 ? String(newPos + 1) : answerKey;
}

export function getOrderedMcqOptions(
  options: McqOption[] | null,
  optionOrder?: number[] | null
): McqOption[] {
  if (!options) return [];
  if (!optionOrder || optionOrder.length === 0) {
    return [...options].sort((a, b) => a.index - b.index);
  }
  const map = new Map(options.map((o) => [o.index, o]));
  const ordered: McqOption[] = [];
  for (const origIdx of optionOrder) {
    const found = map.get(origIdx);
    if (found) ordered.push(found);
  }
  for (const opt of options) {
    if (!ordered.some((o) => o.index === opt.index)) {
      ordered.push(opt);
    }
  }
  return ordered;
}
