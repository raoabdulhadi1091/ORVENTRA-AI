import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function MarkdownView({ content }: { content: string }) {
  return (
    <div className="prose-orventra text-sm leading-relaxed text-[var(--ov-text)] space-y-3">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="font-display text-xl font-semibold text-[var(--ov-text)] pt-3 pb-1 border-b border-[var(--ov-border)]">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)] pt-3 pb-0.5">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-heading text-sm font-semibold text-[var(--ov-accent)] pt-2">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-[var(--ov-text)]/90 leading-[1.68]">{children}</p>
          ),
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1.5 text-[var(--ov-text)]/90">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1.5 text-[var(--ov-text)]/90">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--ov-cyan)] underline decoration-[var(--ov-cyan)]/40 hover:decoration-[var(--ov-cyan)] break-all"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 border border-[var(--ov-border)] rounded-xl">
              <table className="w-full text-xs border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[var(--ov-surface-elevated)] text-[var(--ov-text-muted)]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 text-left font-medium border-b border-[var(--ov-border)] whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-b border-[var(--ov-border)] align-top text-[var(--ov-text)]/90">
              {children}
            </td>
          ),
          code: ({ className, children }) => {
            const isBlock = className?.includes('language-');
            if (isBlock) {
              return (
                <pre className="p-3.5 rounded-xl bg-[#05040A] border border-white/10 overflow-x-auto text-xs font-mono-tech text-[#F0EBEB] leading-relaxed my-2">
                  <code>{children}</code>
                </pre>
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] font-mono-tech text-[12px] text-[var(--ov-accent)]">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="px-4 py-2.5 rounded-xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-text-muted)] italic">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-[var(--ov-border)] my-4" />,
          strong: ({ children }) => (
            <strong className="font-semibold text-[var(--ov-text)]">{children}</strong>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
