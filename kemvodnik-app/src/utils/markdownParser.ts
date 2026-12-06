export type InlineToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "italic"; value: string }
  | { type: "code"; value: string }
  | { type: "link"; label: string; url: string };

export type AlertKind = "WARNING" | "NOTE" | "TIP" | "IMPORTANT" | "CAUTION";

export type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; tokens: InlineToken[] }
  | { type: "paragraph"; tokens: InlineToken[] }
  | { type: "bullet"; indent: number; tokens: InlineToken[] }
  | { type: "ordered"; marker: string; indent: number; tokens: InlineToken[] }
  | { type: "alert"; kind: AlertKind; lines: InlineToken[][] }
  | { type: "blockquote"; lines: InlineToken[][] }
  | { type: "code"; language: string | null; content: string }
  | { type: "hr" };

const INLINE_PATTERN =
  /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_\s][^_]*)_/g;

/**
 * Parses inline GitHub-flavored Markdown tokens: inline code, links, bold, and italic.
 */
export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(INLINE_PATTERN.source, "g");

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }

    if (match[1] !== undefined) {
      tokens.push({ type: "code", value: match[1] });
    } else if (match[2] !== undefined && match[3] !== undefined) {
      tokens.push({ type: "link", label: match[2], url: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: "bold", value: match[4] });
    } else if (match[5] !== undefined) {
      tokens.push({ type: "bold", value: match[5] });
    } else if (match[6] !== undefined) {
      tokens.push({ type: "italic", value: match[6] });
    } else if (match[7] !== undefined) {
      tokens.push({ type: "italic", value: match[7] });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: "text", value: text }];
}

function isAlertKind(raw: string): raw is AlertKind {
  return (
    raw === "WARNING" ||
    raw === "NOTE" ||
    raw === "TIP" ||
    raw === "IMPORTANT" ||
    raw === "CAUTION"
  );
}

/**
 * Parses GitHub release-note Markdown into structured blocks suitable for native rendering.
 * Supports headings, GitHub callout alerts (> [!WARNING]), blockquotes, bullet/numbered lists,
 * horizontal rules, fenced code blocks, bold/italic, inline code, and clickable links.
 */
export function parseMarkdown(source: string): MarkdownBlock[] {
  const normalized = (source || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Skip blank lines
    if (trimmed.length === 0) {
      i += 1;
      continue;
    }

    // Fenced code block (```lang ... ```)
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim() || null;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) {
        i += 1;
      }
      blocks.push({
        type: "code",
        language: lang,
        content: codeLines.join("\n"),
      });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Heading (#, ##, ###, ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(4, headingMatch[1].length) as 1 | 2 | 3 | 4;
      blocks.push({
        type: "heading",
        level,
        tokens: parseInlineMarkdown(headingMatch[2].trim()),
      });
      i += 1;
      continue;
    }

    // Blockquote / GitHub Alert (> [!WARNING] ...)
    if (trimmed.startsWith(">")) {
      const quoteRawLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteRawLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      const firstLine = quoteRawLines[0]?.trim() ?? "";
      const alertMatch = /^\[!(WARNING|NOTE|TIP|IMPORTANT|CAUTION)\]$/i.exec(
        firstLine
      );
      if (alertMatch) {
        const kind = alertMatch[1].toUpperCase();
        const bodyLines = quoteRawLines
          .slice(1)
          .map((l) => l.trim())
          .filter(Boolean)
          .map(parseInlineMarkdown);
        if (isAlertKind(kind)) {
          blocks.push({
            type: "alert",
            kind,
            lines: bodyLines,
          });
          continue;
        }
      }
      const parsedLines = quoteRawLines
        .map((l) => l.trim())
        .filter(Boolean)
        .map(parseInlineMarkdown);
      if (parsedLines.length > 0) {
        blocks.push({
          type: "blockquote",
          lines: parsedLines,
        });
      }
      continue;
    }

    // Bullet list item (-, *, •) with optional leading indentation
    const bulletMatch = /^(\s*)[-*•]\s+(.+)$/.exec(rawLine);
    if (bulletMatch) {
      const indent = Math.min(2, Math.floor(bulletMatch[1].length / 2));
      blocks.push({
        type: "bullet",
        indent,
        tokens: parseInlineMarkdown(bulletMatch[2].trim()),
      });
      i += 1;
      continue;
    }

    // Ordered list item (1. ...)
    const orderedMatch = /^(\s*)(\d+)\.\s+(.+)$/.exec(rawLine);
    if (orderedMatch) {
      const indent = Math.min(2, Math.floor(orderedMatch[1].length / 2));
      blocks.push({
        type: "ordered",
        marker: `${orderedMatch[2]}.`,
        indent,
        tokens: parseInlineMarkdown(orderedMatch[3].trim()),
      });
      i += 1;
      continue;
    }

    // Paragraph (join consecutive plain text lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const nextRaw = lines[i];
      const nextTrim = nextRaw.trim();
      if (
        nextTrim.length === 0 ||
        nextTrim.startsWith("```") ||
        nextTrim.startsWith(">") ||
        /^(#{1,4})\s+/.test(nextTrim) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextTrim) ||
        /^(\s*)[-*•]\s+/.test(nextRaw) ||
        /^(\s*)\d+\.\s+/.test(nextRaw)
      ) {
        break;
      }
      paraLines.push(nextTrim);
      i += 1;
    }

    blocks.push({
      type: "paragraph",
      tokens: parseInlineMarkdown(paraLines.join(" ")),
    });
  }

  return blocks;
}

/**
 * Produces a clean plain-text preview (with Markdown syntax stripped) for compact cards.
 */
export function stripMarkdownToPlainText(source: string): string {
  const blocks = parseMarkdown(source);
  const renderTokens = (tokens: InlineToken[]) =>
    tokens
      .map((t) => (t.type === "link" ? t.label : t.value))
      .join("");

  const out: string[] = [];
  for (const b of blocks) {
    if (b.type === "heading") out.push(renderTokens(b.tokens));
    else if (b.type === "paragraph") out.push(renderTokens(b.tokens));
    else if (b.type === "bullet") out.push(`• ${renderTokens(b.tokens)}`);
    else if (b.type === "ordered") out.push(`${b.marker} ${renderTokens(b.tokens)}`);
    else if (b.type === "alert" || b.type === "blockquote") {
      for (const ln of b.lines) out.push(renderTokens(ln));
    }
  }
  return out.join("\n");
}
