"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// Notes and tutor replies. Citations like [§3] or [§3, §5] become chips that
// jump to that passage of the source.

export function linkCitations(text: string): string {
  return text.replace(/\[((?:§\s?\d+\s*,?\s*)+)\]/g, (_, inner: string) =>
    (inner.match(/\d+/g) ?? []).map((n) => `[§${n}](#cite-${n})`).join(" "),
  );
}

type Props = { text: string; onCite?: (section: number) => void; compact?: boolean; /** One line inside a button or a sentence: no blocks, no citations. */ inline?: boolean };

export function Markdown({ text, onCite, compact, inline }: Props) {
  if (inline) {
    return (
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} allowedElements={["p", "strong", "em", "code", "span", "math", "semantics", "annotation"]} unwrapDisallowed components={{ p: ({ children }) => <>{children}</> }}>
        {text.replace(/\s*\[(?:§\s?\d+\s*,?\s*)+\]/g, "")}
      </ReactMarkdown>
    );
  }
  return (
    <div className={compact ? "md md-compact" : "md"}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a({ href, children }) {
            const cite = /^#cite-(\d+)$/.exec(href ?? "");
            if (cite) {
              const n = Number(cite[1]);
              // Without a handler the chip is only a label, not a dead button.
              if (!onCite) return <span className="cite">§{n}</span>;
              return (
                <button type="button" className="cite" onClick={() => onCite(n)} aria-label={`Source section ${n}`}>
                  §{n}
                </button>
              );
            }
            const safe = href && /^https?:\/\//i.test(href) ? href : undefined;
            return <a href={safe} target="_blank" rel="noreferrer noopener">{children}</a>;
          },
          img: () => null,
        }}
      >
        {linkCitations(text)}
      </ReactMarkdown>
    </div>
  );
}
