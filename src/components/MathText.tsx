"use client";

import React, { memo, useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
  inline?: boolean;
  /** Optional renderer for inline diagram placeholders like [IMG_1], [IMG_2] */
  renderPlaceholder?: (key: string) => React.ReactNode;
}

type Token =
  | { type: "text"; value: string }
  | { type: "inline-math"; value: string; prefix?: string; suffix?: string }
  | { type: "display-math"; value: string }
  | { type: "placeholder"; key: string };

// Bounded LRU cache for KaTeX HTML output so repeated renders skip LaTeX parsing
const KATEX_CACHE_LIMIT = 600;
const katexCache = new Map<string, string>();

function renderKatexHtml(latex: string, displayMode: boolean): string {
  const key = `${displayMode ? "D" : "I"}:${latex}`;
  const cached = katexCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  let html: string;
  try {
    html = katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
    });
  } catch {
    html = `<span class="text-red-600 font-mono text-xs">[LaTeX Error: ${latex.replace(
      /</g,
      "&lt;"
    )}]</span>`;
  }

  if (katexCache.size >= KATEX_CACHE_LIMIT) {
    const oldestKey = katexCache.keys().next().value;
    if (oldestKey !== undefined) {
      katexCache.delete(oldestKey);
    }
  }
  katexCache.set(key, html);
  return html;
}

function tokenize(input: string, enablePlaceholders: boolean): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let textBuf = "";

  const flushText = () => {
    if (textBuf) {
      tokens.push({ type: "text", value: textBuf });
      textBuf = "";
    }
  };

  while (i < input.length) {
    if (input[i] === "\\" && input[i + 1] === "$") {
      textBuf += "$";
      i += 2;
      continue;
    }

    if (enablePlaceholders && input[i] === "[") {
      const match = input.slice(i).match(/^\[((?:EXP_)?IMG_[A-Za-z0-9_-]+)\]/);
      if (match) {
        flushText();
        tokens.push({ type: "placeholder", key: match[1] });
        i += match[0].length;
        continue;
      }
    }

    if (input[i] === "$" && input[i + 1] === "$") {
      const end = input.indexOf("$$", i + 2);
      if (end !== -1) {
        flushText();
        tokens.push({
          type: "display-math",
          value: input.slice(i + 2, end).trim(),
        });
        i = end + 2;
        continue;
      }
    }

    if (input[i] === "$") {
      let end = i + 1;
      let found = -1;
      while (end < input.length) {
        if (input[end] === "\\" && input[end + 1] === "$") {
          end += 2;
          continue;
        }
        if (input[end] === "$") {
          found = end;
          break;
        }
        end++;
      }
      if (found !== -1 && found > i + 1) {
        // Glue immediately preceding opening brackets like ( or [ to the inline math
        let prefix = "";
        const openMatch = textBuf.match(/([([]+)$/);
        if (openMatch) {
          prefix = openMatch[1];
          textBuf = textBuf.slice(0, -prefix.length);
        }

        flushText();

        // Glue immediately trailing closing brackets & punctuation like ), ,, ., : to the inline math
        let nextIdx = found + 1;
        let suffix = "";
        const closeMatch = input.slice(nextIdx).match(/^([)\],.;:!?]+)/);
        if (closeMatch) {
          suffix = closeMatch[1];
          nextIdx += suffix.length;
        }

        tokens.push({
          type: "inline-math",
          value: input.slice(i + 1, found),
          prefix: prefix || undefined,
          suffix: suffix || undefined,
        });
        i = nextIdx;
        continue;
      }
    }

    textBuf += input[i];
    i++;
  }

  flushText();
  return tokens;
}

export const MathText = memo(function MathText({
  text,
  className = "",
  inline = false,
  renderPlaceholder,
}: MathTextProps) {
  const hasPlaceholderRenderer = Boolean(renderPlaceholder);
  const tokens = useMemo(
    () => tokenize(text || "", hasPlaceholderRenderer),
    [text, hasPlaceholderRenderer]
  );

  const Wrapper = inline ? "span" : "div";

  return (
    <Wrapper className={`whitespace-pre-wrap break-words ${className}`}>
      {tokens.map((tok, idx) => {
        if (tok.type === "text") {
          return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
        }
        if (tok.type === "placeholder") {
          const rendered = renderPlaceholder?.(tok.key);
          if (rendered !== undefined && rendered !== null) {
            return <React.Fragment key={idx}>{rendered}</React.Fragment>;
          }
          return (
            <span
              key={idx}
              className="inline-block rounded border border-dashed border-rule-2 bg-paper-2 px-1.5 py-0.5 text-xs font-mono text-ink-2 no-print"
            >
              [{tok.key}]
            </span>
          );
        }
        const isDisplay = tok.type === "display-math";
        const html = renderKatexHtml(tok.value, isDisplay);
        if (isDisplay) {
          return (
            <span
              key={idx}
              className="block my-1"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        if (tok.prefix || tok.suffix) {
          return (
            <span key={idx} className="whitespace-nowrap">
              {tok.prefix}
              <span
                className="inline-block align-baseline"
                dangerouslySetInnerHTML={{ __html: html }}
              />
              {tok.suffix}
            </span>
          );
        }
        return (
          <span
            key={idx}
            className="inline-block align-baseline"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </Wrapper>
  );
});
