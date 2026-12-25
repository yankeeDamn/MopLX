import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { renderDoc } from "@/lib/content/render";
import type { Doc } from "@/lib/content/types";

/** Editor documents first; older articles are still Markdown. */
export default function ArticleBody({ doc, markdown = "" }: { doc: Doc | null; markdown?: string }) {
  const className = "article prose prose-stone dark:prose-invert max-w-none";
  if (doc) return <article className={className} dangerouslySetInnerHTML={{ __html: renderDoc(doc) }} />;
  return (
    <article className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
    </article>
  );
}
