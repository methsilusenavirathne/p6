import {
  DEFAULT_MCQ_OPTIONS,
  type DiagramConfig,
  type Difficulty,
  type McqOption,
  type OptionColumnLayout,
  type QuestionType,
} from "./types";
import { inferOptionColumns } from "./optionLayout";

export interface ParsedQuestionDraft {
  localId: string;
  type: QuestionType;
  topic: string;
  difficulty: Difficulty;
  bodyText: string;
  options: McqOption[] | null;
  optionColumns: OptionColumnLayout;
  answerKey: string;
  explanation: string;
  diagrams: DiagramConfig[];
  errors: string[];
}

export const SAMPLE_GEMINI_PASTE = `===
TYPE: MCQ
DIFFICULTY: HARD
TOPIC: යාන්ත්‍ර විද්‍යාව - චලිතය
Q: ස්කන්ධය $2\\text{ kg}$ වන වස්තුවක් මත $10\\text{ N}$ බලයක් යෙදූ විට එහි ත්වරණය කොපමණද?
1: $2\\text{ m s}^{-2}$
2: $5\\text{ m s}^{-2}$
3: $10\\text{ m s}^{-2}$
4: $20\\text{ m s}^{-2}$
5: $0.2\\text{ m s}^{-2}$
ANS: 2
EXP: $F = ma$ සමීකරණයට අනුව, $a = \\frac{10}{2} = 5\\text{ m s}^{-2}$ වේ.
===
TYPE: MCQ
DIFFICULTY: VERY_HARD
TOPIC: විද්‍යුත් ක්ෂේත්‍ර
Q: රික්තයක $r$ දුරකින් තබා ඇති $+q$ සහ $-2q$ ලක්ෂ්‍යීය ආරෝපණ දෙකක් අතර කූලෝම් ආකර්ෂණ බලය $F$ වේ. ආරෝපණ අතර දුර $2r$ දක්වා වැඩි කළහොත් නව බලය වන්නේ,
1: $\\frac{F}{4}$
2: $\\frac{F}{2}$
3: $F$
4: $2F$
5: $4F$
ANS: 1
EXP: කූලෝම් නියමය අනුව $F \\propto \\frac{1}{r^2}$ වේ. දුර දෙගුණ කළ විට $F' = \\frac{F}{2^2} = \\frac{F}{4}$ වේ.
===
TYPE: STRUCTURED_ESSAY
TOPIC: තාපය
Q: (a) තාප ධාරිතාව සහ විශිෂ්ට තාප ධාරිතාව අතර වෙනස පැහැදිලි කරන්න.
(b) ස්කන්ධය $500\\text{ g}$ වන තඹ කැබැල්ලක උෂ්ණත්වය $30^\\circ\\text{C}$ සිට $80^\\circ\\text{C}$ දක්වා ඉහළ නැංවීමට අවශ්‍ය තාප ප්‍රමාණය ගණනය කරන්න. (තඹවල විශිෂ්ට තාප ධාරිතාව $c = 400\\text{ J kg}^{-1}\\text{ K}^{-1}$)
ANS: (a) වස්තුවක උෂ්ණත්වය $1\\text{ K}$ කින් ඉහළ නැංවීමට අවශ්‍ය තාපය තාප ධාරිතාව වේ. ඒකක ස්කන්ධයක් සඳහා එය විශිෂ්ට තාප ධාරිතාව වේ.
(b) $Q = mc\\Delta\\theta = 0.5 \\times 400 \\times (80 - 30) = 10\\,000\\text{ J} = 10\\text{ kJ}$
EXP: ස්කන්ධය කිලෝග්‍රෑම්වලට පරිවර්තනය කරන්න: $m = 0.5\\text{ kg}$ සහ $\\Delta\\theta = 50\\text{ K}$.
===`;

export const GEMINI_PROMPT_TEMPLATE = `Generate Sri Lankan G.C.E. A/L Physics questions in Sinhala medium using LaTeX ($...$ for inline symbols, $$...$$ for equation steps). Output ONLY in this exact tagged-text format separated by === lines (no markdown code fences):

===
TYPE: MCQ
DIFFICULTY: STANDARD
TOPIC: <Sinhala Physics Unit>
Q: <Question text in Sinhala with $LaTeX$>
1: <Option 1>
2: <Option 2>
3: <Option 3>
4: <Option 4>
5: <Option 5>
ANS: <1-5>
EXP: <Short Sinhala explanation line>
$$<Equation step 1 = result>$$
<Next short step in Sinhala>
$$<Equation step 2 = final answer>$$
===

Rules:
- TYPE must be MCQ, STRUCTURED_ESSAY, or ESSAY.
- DIFFICULTY is optional: STANDARD, HARD, or VERY_HARD.
- In EXP:, put each step and each $$...$$ calculation equation on its own line (do NOT cram all steps into one paragraph). Use scientific symbols (\\therefore, \\Rightarrow, \\propto, \\frac{a}{b}, \\sqrt{}).
- For STRUCTURED_ESSAY or ESSAY, omit lines 1: to 5:, put each part (a), (b), (c) on its own line in Q:, ANS:, and EXP:, and mark scored steps with \\quad \\text{--- (01)} inside equations or --- (01) at the end of text steps (rendered as bold right-side marks in the Marking Scheme).`;

function parseType(raw: string): QuestionType {
  const norm = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (norm === "STRUCTURED" || norm === "STRUCTURED_ESSAY") {
    return "STRUCTURED_ESSAY";
  }
  if (norm === "ESSAY") {
    return "ESSAY";
  }
  return "MCQ";
}

function parseDifficulty(raw: string): Difficulty {
  const norm = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (norm === "VERY_HARD" || norm === "VERYHARD") return "VERY_HARD";
  if (norm === "HARD") return "HARD";
  return "STANDARD";
}

export function parseTaggedQuestions(rawText: string): ParsedQuestionDraft[] {
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    // Handle glued TYPE: headers when copying from Gemini UI drops === horizontal rules
    .replace(
      /([^\n=])(\s*TYPE\s*:\s*(?:MCQ|STRUCTURED_ESSAY|STRUCTURED|ESSAY)\b)/gi,
      "$1\n===\n$2"
    )
    // Also split when a new TYPE: line appears without a preceding === separator
    .replace(
      /\n(\s*TYPE\s*:\s*(?:MCQ|STRUCTURED_ESSAY|STRUCTURED|ESSAY)\b)/gi,
      "\n===\n$1"
    )
    // Support --- horizontal rules as block separators too
    .replace(/^\s*-{3,}\s*$/gm, "===")
    .trim();

  if (!normalized) return [];

  // Split by lines containing only === (3 or more equals signs)
  const rawBlocks = normalized
    .split(/^\s*={3,}\s*$/m)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  return rawBlocks.map((block, blockIdx) => {
    const lines = block.split("\n");

    let type: QuestionType = "MCQ";
    let difficulty: Difficulty = "STANDARD";
    let topic = "";
    const qLines: string[] = [];
    const optMap = new Map<number, string[]>();
    const ansLines: string[] = [];
    const expLines: string[] = [];

    type ActiveField =
      | "NONE"
      | "Q"
      | "OPT_1"
      | "OPT_2"
      | "OPT_3"
      | "OPT_4"
      | "OPT_5"
      | "ANS"
      | "EXP";

    let active: ActiveField = "NONE";

    for (const line of lines) {
      const tagMatch = line.match(
        /^\s*(TYPE|DIFFICULTY|TOPIC|Q|ANS|ANSWER|EXP|EXPLANATION|1|2|3|4|5)\s*:\s*(.*)$/i
      );

      if (tagMatch) {
        const tag = tagMatch[1].toUpperCase();
        const rest = tagMatch[2];

        switch (tag) {
          case "TYPE":
            type = parseType(rest);
            active = "NONE";
            break;
          case "DIFFICULTY":
            difficulty = parseDifficulty(rest);
            active = "NONE";
            break;
          case "TOPIC":
            topic = rest.trim();
            active = "NONE";
            break;
          case "Q":
            qLines.push(rest);
            active = "Q";
            break;
          case "1":
          case "2":
          case "3":
          case "4":
          case "5": {
            const num = Number(tag);
            if (!optMap.has(num)) optMap.set(num, []);
            optMap.get(num)!.push(rest);
            active = `OPT_${num}` as ActiveField;
            break;
          }
          case "ANS":
          case "ANSWER":
            ansLines.push(rest);
            active = "ANS";
            break;
          case "EXP":
          case "EXPLANATION":
            expLines.push(rest);
            active = "EXP";
            break;
        }
      } else {
        // Continuation line for multi-line fields
        if (active === "Q") {
          qLines.push(line);
        } else if (active === "ANS") {
          ansLines.push(line);
        } else if (active === "EXP") {
          expLines.push(line);
        } else if (active.startsWith("OPT_")) {
          const num = Number(active.slice(4));
          optMap.get(num)?.push(line);
        }
      }
    }

    const bodyText = qLines.join("\n").trim();
    const rawAns = ansLines.join("\n").trim();
    const rawExp = expLines.join("\n").trim();

    // For Essay / Structured Essay, unify marking scheme into answerKey (no separate EXP needed)
    let answerKey = rawAns;
    let explanation = rawExp;
    if (type !== "MCQ") {
      if (rawExp && !rawAns) {
        answerKey = rawExp;
        explanation = "";
      } else if (rawExp && rawAns) {
        answerKey = rawExp;
        explanation = "";
      }
    }

    let options: McqOption[] | null = null;
    if (type === "MCQ") {
      options = DEFAULT_MCQ_OPTIONS().map((def) => ({
        index: def.index,
        text: (optMap.get(def.index) ?? []).join("\n").trim(),
      }));
    }

    const errors: string[] = [];
    if (!bodyText) errors.push("Missing Q: question text");
    if (!answerKey) errors.push("Missing ANS: answer key");
    if (type === "MCQ" && options) {
      const filledCount = options.filter((o) => o.text.trim().length > 0).length;
      if (filledCount < 2) {
        errors.push("MCQ should have choices 1: through 5:");
      }
    }

    return {
      localId: `draft_${Date.now()}_${blockIdx}_${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      type,
      topic,
      difficulty,
      bodyText,
      options,
      optionColumns: type === "MCQ" ? inferOptionColumns(options) : 1,
      answerKey,
      explanation,
      diagrams: [],
      errors,
    };
  });
}
