import type { McqOption, OptionColumnLayout } from "./types";

/**
 * Estimates the visible character width of an MCQ option string
 * after stripping LaTeX command overhead and weighting Sinhala characters.
 */
export function estimateOptionVisualLength(raw: string): number {
  let s = raw.trim();
  if (!s) return 0;

  // Replace \frac{a}{b} (and \dfrac, \tfrac) with the wider of numerator/denominator
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(
      /\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,
      (_, num: string, den: string) =>
        num.length >= den.length ? num : den
    );
  }

  // Unwrap text/font commands and \sqrt
  for (let pass = 0; pass < 3; pass++) {
    s = s.replace(
      /\\(?:text|mathrm|mathbf|mathit|operatorname|rm)\s*\{([^{}]*)\}/g,
      "$1"
    );
    s = s.replace(/\\sqrt(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g, "√$1");
  }

  // Strip sizing/spacing directives
  s = s.replace(
    /\\(?:left|right|displaystyle|textstyle|scriptstyle|quad|qquad)\b/g,
    ""
  );
  s = s.replace(/\\[,;:! ]/g, " ");

  // Remaining LaTeX symbol commands (\times, \Omega, \mu, \circ, etc.) render as ~1 glyph
  s = s.replace(/\\[a-zA-Z]+/g, "X");

  // Strip structural LaTeX delimiters
  s = s.replace(/[$^_{}]/g, "");

  // Normalize whitespace
  s = s.replace(/\s+/g, " ").trim();

  let width = 0;
  for (const ch of s) {
    const code = ch.charCodeAt(0);
    if (code === 0x200d || code === 0x200c) {
      // Zero-width joiner / non-joiner
      width += 0;
    } else if (
      (code >= 0x0dca && code <= 0x0ddf) ||
      code === 0x0d82 ||
      code === 0x0d83
    ) {
      // Sinhala combining vowel signs & hal kirima
      width += 0.25;
    } else if (code >= 0x0d85 && code <= 0x0dc6) {
      // Sinhala base consonants & vowels
      width += 1.15;
    } else {
      width += 1;
    }
  }

  return Math.ceil(width);
}

/**
 * Picks the most compact horizontal grid (5, 3, 2, or 1 columns) that fits all
 * MCQ options cleanly without cramped wrapping, matching standard Sri Lankan A/L
 * MCQ paper typesetting.
 */
export function inferOptionColumns(
  options: McqOption[] | null | undefined,
  narrowColumn = false
): OptionColumnLayout {
  if (!options || options.length === 0) return 1;

  const hasDiagram = options.some((o) => Boolean(o.diagramUrl));
  const hasNewline = options.some((o) => o.text.trim().includes("\n"));
  const maxLen = options.reduce(
    (max, o) => Math.max(max, estimateOptionVisualLength(o.text)),
    0
  );

  if (hasDiagram) {
    if (narrowColumn) {
      return !hasNewline && maxLen <= 14 ? 2 : 1;
    }
    if (!hasNewline && maxLen <= 18) return 3;
    if (!hasNewline && maxLen <= 40) return 2;
    return 1;
  }

  if (hasNewline) return 1;

  if (narrowColumn) {
    if (maxLen <= 6) return 5;
    if (maxLen <= 13) return 3;
    if (maxLen <= 22) return 2;
    return 1;
  }

  // Full-width A4 single-column paper (~180 mm)
  if (maxLen <= 14) return 5;
  if (maxLen <= 28) return 3;
  if (maxLen <= 52) return 2;
  return 1;
}

/**
 * Resolves the effective MCQ option column count when rendering a question.
 * When autoFit is enabled, legacy/default 1-column MCQs automatically snap into
 * compact horizontal rows (5, 3, or 2 columns) based on option lengths.
 */
export function resolveEffectiveOptionColumns(
  savedColumns: OptionColumnLayout | undefined,
  options: McqOption[] | null | undefined,
  autoFit: boolean,
  narrowColumn = false
): OptionColumnLayout {
  const base: OptionColumnLayout = savedColumns ?? 1;
  if (!autoFit) return base;

  const inferred = inferOptionColumns(options, narrowColumn);
  if (base === 1) {
    return inferred;
  }
  if (narrowColumn && base > inferred) {
    return inferred;
  }
  return base;
}
