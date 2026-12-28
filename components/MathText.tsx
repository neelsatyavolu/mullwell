import { Markdown } from "@/components/Markdown";
import { splitMath } from "@/lib/study/markup";

/**
 * Text that may have formulas in it: a question, an answer, a quote. Only the
 * formulas change. A price, a blank or an asterisk shows as written.
 */
export function MathText({ text }: { text: string }) {
  return splitMath(text).map((part, i) => (part.math ? <Markdown key={i} text={part.text} inline /> : part.text));
}
