"use client";

import * as React from "react";

/** Renders basic inline Markdown (**bold**, *italic*, `code`) safely as React nodes. */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={`${keyPrefix}-${idx++}`} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={`${keyPrefix}-${idx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={`${keyPrefix}-${idx++}`}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-muted-foreground">
        Nothing written yet. Switch to Write mode to start reflecting.
      </p>
    );
  }

  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let ulBuffer: string[] = [];
  let olBuffer: string[] = [];

  const flushLists = (key: string) => {
    if (ulBuffer.length > 0) {
      blocks.push(
        <ul
          key={`${key}-ul`}
          className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-foreground/90"
        >
          {ulBuffer.map((item, i) => (
            <li key={`${key}-ul-${i}`}>{renderInline(item, `${key}-ul-${i}`)}</li>
          ))}
        </ul>
      );
      ulBuffer = [];
    }
    if (olBuffer.length > 0) {
      blocks.push(
        <ol
          key={`${key}-ol`}
          className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-foreground/90"
        >
          {olBuffer.map((item, i) => (
            <li key={`${key}-ol-${i}`}>{renderInline(item, `${key}-ol-${i}`)}</li>
          ))}
        </ol>
      );
      olBuffer = [];
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const key = `md-${index}`;

    if (/^[-*]\s+/.test(line)) {
      if (olBuffer.length > 0) flushLists(key);
      ulBuffer.push(line.replace(/^[-*]\s+/, ""));
      return;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (ulBuffer.length > 0) flushLists(key);
      olBuffer.push(line.replace(/^\d+\.\s+/, ""));
      return;
    }
    flushLists(`${key}-list`);

    if (!line.trim()) {
      blocks.push(<div key={key} className="h-2" />);
    } else if (line.startsWith("### ")) {
      blocks.push(
        <h3
          key={key}
          className="pt-2 text-sm font-semibold tracking-tight text-foreground"
        >
          {renderInline(line.slice(4), key)}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={key}
          className="pt-3 text-base font-semibold tracking-tight text-foreground"
        >
          {renderInline(line.slice(3), key)}
        </h2>
      );
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h1
          key={key}
          className="pt-3 text-lg font-semibold tracking-tight text-foreground"
        >
          {renderInline(line.slice(2), key)}
        </h1>
      );
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={key}
          className="border-l-2 border-primary/60 pl-3 text-sm italic text-muted-foreground"
        >
          {renderInline(line.slice(2), key)}
        </blockquote>
      );
    } else {
      blocks.push(
        <p key={key} className="text-sm leading-relaxed text-foreground/90">
          {renderInline(line, key)}
        </p>
      );
    }
  });

  flushLists("md-final-list");

  return <div className="space-y-1.5">{blocks}</div>;
}
