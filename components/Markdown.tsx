"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { readableMath } from "@/lib/study/markup";

// Notes and tutor replies. Citations like [§3] or [§3, §5] become chips that
// jump to that passage of the source.

export function linkCitations(text: string): string {
  return text.replace(/\[((?:§\s?\d+\s*,?\s*)+)\]/g, (_, inner: string) =>
    (inner.match(/\d+/g) ?? []).map((n) => `[§${n}](#cite-${n})`).join(" "),
  );
}

/** What has no place inside a button or a sentence. Everything else stays: formulas are drawn with many kinds of element. */
const BLOCKS = ["a", "img", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "hr"];

type Props = { text: string; onCite?: (section: number) => void; compact?: boolean; /** One line inside a button or a sentence: no blocks, no citations. */ inline?: boolean };

export function Markdown({ text, onCite, compact, inline }: Props) {
  if (inline) {
    return (
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} disallowedElements={BLOCKS} unwrapDisallowed components={{ p: ({ children }) => <>{children}</> }}>
        {readableMath(text).replace(/\s*\[(?:§\s?\d+\s*,?\s*)+\]/g, "")}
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
        {linkCitations(readableMath(text))}
      </ReactMarkdown>
    </div>
  );
}
