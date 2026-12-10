/**
 * Smart formatter for Marking Scheme / Answer Key worked explanations.
 * Turns dense single-line prose + inline LaTeX into clean, step-by-step
 * scientific solutions with vertically aligned equations (matching Sri Lankan
 * A/L printed marking schemes) without mutating stored database text.
 */

function splitTopLevelEquals(latex: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let buf = "";

  for (let i = 0; i < latex.length; i++) {
    const ch = latex[i];
    if (ch === "\\" && i + 1 < latex.length) {
      buf += ch + latex[i + 1];
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") depth = Math.max(0, depth - 1);

    if (
      ch === "=" &&
      depth === 0 &&
      latex[i - 1] !== "<" &&
      latex[i - 1] !== ">" &&
      latex[i - 1] !== "!" &&
      latex[i - 1] !== "&" &&
      latex[i + 1] !== "="
    ) {
      parts.push(buf.trim());
      buf = "";
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function shouldPromoteToDisplay(latex: string): boolean {
  const trimmed = latex.trim();
  if (!trimmed || trimmed.includes("\\begin{")) return false;
  const hasEquals = splitTopLevelEquals(trimmed).length >= 2;
  const hasPropto = trimmed.includes("\\propto");
  if (!hasEquals && !hasPropto) return false;

  const hasFractionOrRoot =
    trimmed.includes("\\frac") ||
    trimmed.includes("\\sqrt") ||
    trimmed.includes("\\times");
  const eqParts = splitTopLevelEquals(trimmed);

  // Promote equations with fractions/roots, chained '=' steps, or substantial calculations
  return (
    hasFractionOrRoot ||
    eqParts.length >= 3 ||
    trimmed.length >= 22
  );
}

function formatDisplayEquation(latex: string): string {
  const trimmed = latex.trim();
  if (trimmed.includes("\\begin{")) {
    return `$$${trimmed}$$`;
  }

  // Preserve trailing mark tag (e.g. \quad \text{--- (02)}) outside any aligned environment
  const markSuffixRe =
    /((?:\s*\\(?:quad|qquad|,|;|:|\s))*\s*(?:\\text\s*\{\s*(?:[-–—]{1,3}\s*)?\(\d{1,2}\)\s*\}|(?:[-–—]{2,3}\s*)\(\d{1,2}\)))\s*$/;
  const markMatch = trimmed.match(markSuffixRe);
  const bodyLatex = markMatch
    ? trimmed.slice(0, markMatch.index).trim()
    : trimmed;
  const markSuffix = markMatch ? markMatch[1] : "";

  const parts = splitTopLevelEquals(bodyLatex);
  // Vertically align chained '=' steps when wide enough to wrap in an 87mm column
  if (parts.length >= 3 && bodyLatex.length > 30) {
    const [lhs, firstRhs, ...rest] = parts;
    const rows = [
      `${lhs} &= ${firstRhs}`,
      ...rest.map((r) => `&= ${r}`),
    ];
    return `$$\\begin{aligned}${rows.join(" \\\\ ")}\\end{aligned}${markSuffix}$$`;
  }

  return `$$${bodyLatex}${markSuffix}$$`;
}

/**
 * Formats a marking scheme explanation into crisp step-by-step lines and
 * aligned display equations. Safe to run on both already-formatted multi-line
 * text and dense single-paragraph explanations.
 */
export function formatMarkingExplanation(raw: string): string {
  if (!raw || !raw.trim()) return "";

  let text = raw.replace(/\r\n/g, "\n").trim();

  // Strip accidental leading "EXP:" label if pasted directly into explanation
  text = text.replace(/^EXP\s*:\s*/i, "");

  // Separate glued sub-part labels right after a mark like "--- (01)(b)" or "$$(a) (ii)"
  text = text.replace(
    /(\(\d{1,2}\))(?=\s*\((?:[a-f]|i{1,3}|iv|v)\))/gi,
    "$1\n"
  );

  // 1. Put sub-parts (a), (b), (c), (d), (i), (ii), (iii) on their own lines when mid-paragraph,
  //    but keep combined headings like "(a) (i)" together on one line.
  text = text.replace(
    /([^\n)])\s+(\((?:[a-f]|i{1,3}|iv|v)\)\s)/g,
    "$1\n$2"
  );

  // 2. Break dense Sinhala explanation sentences onto new lines after sentence endings
  text = text.replace(
    /(වේ\.|ලැබේ\.|වෙයි\.|නොවේ\.|විය යුතුය\.)\s+(?=[^\n])/g,
    "$1\n"
  );

  // 3. Promote substantial inline $...$ calculation equations into left-aligned $$...$$ display blocks
  // Walk character-by-character so existing $$...$$ blocks are preserved untouched
  let out = "";
  let i = 0;

  while (i < text.length) {
    // Preserve escaped \$
    if (text[i] === "\\" && text[i + 1] === "$") {
      out += "\\$";
      i += 2;
      continue;
    }

    // Existing display math $$...$$ -> format chained '=' neatly
    if (text[i] === "$" && text[i + 1] === "$") {
      const end = text.indexOf("$$", i + 2);
      if (end !== -1) {
        const inner = text.slice(i + 2, end).trim();
        const prefix = out.length > 0 && !out.endsWith("\n") ? "\n" : "";
        out += `${prefix}${formatDisplayEquation(inner)}\n`;
        i = end + 2;
        continue;
      }
    }

    // Inline math $...$
    if (text[i] === "$") {
      let end = i + 1;
      let found = -1;
      while (end < text.length) {
        if (text[end] === "\\" && text[end + 1] === "$") {
          end += 2;
          continue;
        }
        if (text[end] === "$") {
          found = end;
          break;
        }
        end++;
      }

      if (found !== -1 && found > i + 1) {
        const inner = text.slice(i + 1, found);
        if (shouldPromoteToDisplay(inner)) {
          // Trim trailing space before inserting display block
          out = out.replace(/[ \t]+$/, "");
          const prefix = out.length > 0 && !out.endsWith("\n") ? "\n" : "";
          // Consume optional trailing Sinhala "වේ." / "ලැබේ." right after a promoted equation
          const after = text.slice(found + 1);
          const trailingMatch = after.match(/^\s*(වේ\.|ලැබේ\.)\s*/);
          out += `${prefix}${formatDisplayEquation(inner)}\n`;
          if (trailingMatch) {
            i = found + 1 + trailingMatch[0].length;
          } else {
            i = found + 1;
            // Skip leading space on the continuation line
            while (i < text.length && (text[i] === " " || text[i] === "\t")) {
              i++;
            }
          }
          continue;
        }

        out += text.slice(i, found + 1);
        i = found + 1;
        continue;
      }
    }

    out += text[i];
    i++;
  }

  // Clean up redundant blank lines
  return out
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
