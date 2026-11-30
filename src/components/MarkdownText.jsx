import { Fragment } from 'react';

function renderInline(text, keyPrefix = 'in') {
  const tokens = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    const key = `${keyPrefix}-${idx++}`;
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={key} className="font-semibold text-white">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push(
        <em key={key} className="italic text-slate-200">
          {raw.slice(1, -1)}
        </em>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push(
        <code
          key={key}
          className="rounded bg-slate-900/90 border border-slate-700 px-1.5 py-0.5 font-mono text-[12px] text-sky-300"
        >
          {raw.slice(1, -1)}
        </code>
      );
    } else if (raw.startsWith('[')) {
      const linkMatch = raw.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        tokens.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-sky-400 underline decoration-sky-400/50 hover:text-sky-300"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(raw);
      }
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

export function MarkdownText({ content }) {
  if (!content) return null;
  const lines = String(content).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <pre
          key={`code-${blocks.length}`}
          className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-950/90 p-2.5 font-mono text-xs text-slate-200"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Bullet list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="list-disc pl-5 space-y-1 text-sm text-slate-200">
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `li-${blocks.length}-${idx}`)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${blocks.length}`} className="list-decimal pl-5 space-y-1 text-sm text-slate-200">
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `oli-${blocks.length}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const cls =
        level === 1
          ? 'text-base font-bold text-white'
          : level === 2
            ? 'text-sm font-bold text-slate-100'
            : 'text-sm font-semibold text-slate-200';
      blocks.push(
        <div key={`h-${blocks.length}`} className={cls}>
          {renderInline(hMatch[2], `h-${blocks.length}`)}
        </div>
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('> ')) {
      blocks.push(
        <blockquote
          key={`bq-${blocks.length}`}
          className="border-l-2 border-sky-400/70 pl-3 text-sm italic text-slate-300"
        >
          {renderInline(line.trim().slice(2), `bq-${blocks.length}`)}
        </blockquote>
      );
      i += 1;
      continue;
    }

    if (line.trim() === '') {
      blocks.push(<div key={`sp-${blocks.length}`} className="h-1.5" />);
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${blocks.length}`} className="text-sm text-slate-200 leading-relaxed">
        {renderInline(line, `p-${blocks.length}`)}
      </p>
    );
    i += 1;
  }

  return (
    <div className="space-y-1.5 break-words">
      {blocks.map((block, idx) => (
        <Fragment key={idx}>{block}</Fragment>
      ))}
    </div>
  );
}
