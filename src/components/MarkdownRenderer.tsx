import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  // Parse **bold**, *italic*, and `code` cleanly without raw HTML injection
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[0.86em] border border-slate-200/80"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length >= 2) {
      return (
        <em key={idx} className="italic text-slate-700">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{tok}</React.Fragment>;
  });
}

export function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listBuffer: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listBuffer) return;
    if (listBuffer.ordered) {
      elements.push(
        <ol key={`${keyPrefix}-ol`} className="my-3 ml-5 list-decimal space-y-1.5 text-[15px] leading-relaxed text-slate-700">
          {listBuffer.items.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul key={`${keyPrefix}-ul`} className="my-3 ml-5 list-disc space-y-1.5 text-[15px] leading-relaxed text-slate-700">
          {listBuffer.items.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
    }
    listBuffer = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushList(`line-${index}`);
      return;
    }

    if (trimmed.startsWith('### ')) {
      flushList(`line-${index}`);
      elements.push(
        <h3
          key={`h3-${index}`}
          className="mt-5 mb-2 text-base font-semibold text-slate-900 tracking-tight"
        >
          {renderInline(trimmed.slice(4))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(`line-${index}`);
      elements.push(
        <h2
          key={`h2-${index}`}
          className="mt-6 mb-2.5 pb-1.5 border-b border-slate-200/80 text-lg font-semibold text-slate-900 tracking-tight first:mt-0"
        >
          {renderInline(trimmed.slice(3))}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('# ')) {
      flushList(`line-${index}`);
      elements.push(
        <h2
          key={`h1-${index}`}
          className="mt-6 mb-2.5 text-xl font-semibold text-slate-900 tracking-tight first:mt-0"
        >
          {renderInline(trimmed.slice(2))}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const itemText = trimmed.slice(2);
      if (listBuffer && !listBuffer.ordered) {
        listBuffer.items.push(itemText);
      } else {
        flushList(`line-${index}`);
        listBuffer = { ordered: false, items: [itemText] };
      }
      return;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      const itemText = orderedMatch[1];
      if (listBuffer && listBuffer.ordered) {
        listBuffer.items.push(itemText);
      } else {
        flushList(`line-${index}`);
        listBuffer = { ordered: true, items: [itemText] };
      }
      return;
    }

    flushList(`line-${index}`);
    elements.push(
      <p key={`p-${index}`} className="my-2.5 text-[15px] leading-[1.68] text-slate-700 max-w-[70ch]">
        {renderInline(trimmed)}
      </p>
    );
  });

  flushList('end');

  if (elements.length === 0) {
    return (
      <p className="text-sm text-slate-400 italic">
        No lecture notes written yet. Switch to Edit mode to capture lecture prose, equations, or action items.
      </p>
    );
  }

  return <div className="space-y-0.5">{elements}</div>;
}
