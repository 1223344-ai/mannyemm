import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyTextSafely } from '../utils/clipboard';

interface MarkdownRendererProps {
  content: string;
}

function isSafeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`${keyPrefix}-b-${idx++}`}
          className="font-semibold text-[#0f1824] dark:text-[#f8fafc]"
        >
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded-md bg-[#e8edf5] px-1.5 py-0.5 font-mono text-[13px] text-[#185745] dark:bg-[#1a2738] dark:text-[#e3bc71]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#185745]/50 underline-offset-4 transition-colors hover:text-[#185745] dark:decoration-[#d8ae5e]/50 dark:hover:text-[#e3bc71]"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextSafely(code);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#d9e1ec] bg-[#eef2f8] dark:border-[#1e2c3f] dark:bg-[#0c1420]">
      <div className="flex items-center justify-between border-b border-[#d9e1ec] px-3.5 py-2 text-xs text-[#56677c] dark:border-[#1e2c3f] dark:text-[#8fa1b6]">
        <span className="font-mono">{lang || 'код'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Скопировать код"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#3b4b5f] transition-colors hover:bg-[#dce3ec]/60 hover:text-[#0f1824] dark:text-[#b2c1d4] dark:hover:bg-[#1a2738] dark:hover:text-[#f1f5f9] whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Скопировано' : 'Копировать'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-[#0f1824] dark:text-[#e6edf5]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const blocks: React.ReactNode[] = [];
  const fenceSplit = content.split(/(```[\s\S]*?```)/g);

  fenceSplit.forEach((segment, segIdx) => {
    if (!segment) return;

    if (segment.startsWith('```') && segment.endsWith('```')) {
      const inner = segment.slice(3, -3);
      const newlineIdx = inner.indexOf('\n');
      const lang = newlineIdx >= 0 ? inner.slice(0, newlineIdx).trim() : '';
      const code = newlineIdx >= 0 ? inner.slice(newlineIdx + 1) : inner;
      blocks.push(<CodeBlock key={`code-${segIdx}`} code={code.replace(/\n$/, '')} lang={lang} />);
      return;
    }

    const lines = segment.split('\n');
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Headings
      const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2];
        const className =
          level === 1
            ? 'mt-5 mb-2 text-xl font-semibold tracking-tight text-[#0f1824] dark:text-[#f8fafc]'
            : level === 2
              ? 'mt-4 mb-2 text-lg font-semibold tracking-tight text-[#0f1824] dark:text-[#f8fafc]'
              : 'mt-4 mb-1.5 text-[15px] font-semibold text-[#0f1824] dark:text-[#f1f5f9]';
        blocks.push(
          <h3 key={`h-${segIdx}-${i}`} className={className}>
            {renderInline(text, `h-${segIdx}-${i}`)}
          </h3>,
        );
        i++;
        continue;
      }

      // Blockquote (styled cleanly with border + soft surface, no thick left bar)
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        blocks.push(
          <blockquote
            key={`q-${segIdx}-${i}`}
            className="my-3 rounded-xl border border-[#d9e1ec] bg-[#eef2f8]/70 px-4 py-3 text-[14.5px] leading-relaxed text-[#334457] dark:border-[#1e2c3f] dark:bg-[#111b29] dark:text-[#cbd6e4]"
          >
            {quoteLines.map((ql, qi) => (
              <p key={qi} className={qi > 0 ? 'mt-1.5' : ''}>
                {renderInline(ql, `q-${segIdx}-${i}-${qi}`)}
              </p>
            ))}
          </blockquote>,
        );
        continue;
      }

      // Unordered list
      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i++;
        }
        blocks.push(
          <ul key={`ul-${segIdx}-${i}`} className="my-2.5 space-y-1.5 pl-5 list-disc marker:text-[#185745] dark:marker:text-[#d8ae5e]">
            {items.map((item, idx) => (
              <li key={idx} className="leading-[1.65]">
                {renderInline(item, `ul-${segIdx}-${i}-${idx}`)}
              </li>
            ))}
          </ul>,
        );
        continue;
      }

      // Ordered list
      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          i++;
        }
        blocks.push(
          <ol key={`ol-${segIdx}-${i}`} className="my-2.5 space-y-1.5 pl-5 list-decimal marker:font-medium marker:text-[#185745] dark:marker:text-[#d8ae5e]">
            {items.map((item, idx) => (
              <li key={idx} className="leading-[1.65]">
                {renderInline(item, `ol-${segIdx}-${i}-${idx}`)}
              </li>
            ))}
          </ol>,
        );
        continue;
      }

      // Horizontal rule
      if (/^---+$/.test(trimmed)) {
        blocks.push(
          <hr
            key={`hr-${segIdx}-${i}`}
            className="my-4 border-0 border-t border-[#d9e1ec] dark:border-[#1e2c3f]"
          />,
        );
        i++;
        continue;
      }

      // Paragraph
      const paraLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^(#{1,3}\s+|>\s?|[-*•]\s+|\d+[.)]\s+|---+$)/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i]);
        i++;
      }
      blocks.push(
        <p key={`p-${segIdx}-${i}`} className="my-2 first:mt-0 last:mb-0 leading-[1.68]">
          {paraLines.map((pl, pi) => (
            <React.Fragment key={pi}>
              {pi > 0 && <br />}
              {renderInline(pl, `p-${segIdx}-${i}-${pi}`)}
            </React.Fragment>
          ))}
        </p>,
      );
    }
  });

  return <div className="text-[15px] text-[#1c2838] dark:text-[#e6edf5] break-words">{blocks}</div>;
}
