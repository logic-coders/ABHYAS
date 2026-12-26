'use client';

import React from 'react';

/**
 * Renders SEBI IT question stems cleanly, displaying triple-backtick code blocks
 * (Java / C++ / Python / SQL / Regex) in scrollable dark monospace frames.
 */
export default function SebiStemRenderer({ text }: { text: string }) {
  const safeText = String(text || '');
  const parts = safeText.split(/(```[\s\S]*?```)/g);

  return (
    <div className="sebi-stem">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const inner = part.slice(3, -3);
          const firstNl = inner.indexOf('\n');
          let lang = '';
          let code = inner;
          if (firstNl !== -1 && /^[a-zA-Z0-9+#_-]{1,15}$/.test(inner.slice(0, firstNl).trim())) {
            lang = inner.slice(0, firstNl).trim();
            code = inner.slice(firstNl + 1);
          }
          return (
            <div key={idx} className="sebi-code-wrap">
              {lang && <span className="sebi-code-lang">{lang.toUpperCase()}</span>}
              <pre className="sebi-code-pre">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }
        if (!part) return null;
        return (
          <span key={idx} className="sebi-stem-text">
            {part}
          </span>
        );
      })}

      <style jsx>{`
        .sebi-stem {
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          min-width: 0;
        }
        .sebi-stem-text {
          white-space: pre-wrap;
          word-break: break-word;
          line-height: 1.62;
        }
        .sebi-code-wrap {
          background: #0d1117;
          border: 1px solid #30363d;
          border-radius: 8px;
          overflow: hidden;
          max-width: 100%;
        }
        .sebi-code-lang {
          display: block;
          font-size: 0.64rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: #8b949e;
          background: #161b22;
          padding: 0.25rem 0.7rem;
          border-bottom: 1px solid #30363d;
        }
        .sebi-code-pre {
          margin: 0;
          padding: 0.75rem 0.85rem;
          overflow-x: auto;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 0.84rem;
          line-height: 1.5;
          color: #e6edf3;
          -webkit-overflow-scrolling: touch;
        }
        @media (max-width: 600px) {
          .sebi-code-pre {
            font-size: 0.76rem;
            padding: 0.65rem;
          }
        }
      `}</style>
    </div>
  );
}
