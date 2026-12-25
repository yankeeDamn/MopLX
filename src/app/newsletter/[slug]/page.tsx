import Link from "next/link";
import { notFound } from "next/navigation";
import ArticleBody from "@/components/ArticleBody";
import NewsletterForm from "@/components/NewsletterForm";
import { getIssue } from "@/lib/public-content";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const issue = await getIssue((await params).slug);
  return issue ? { title: `${issue.subject} - MopLX`, description: issue.preheader } : { title: "Not Found" };
}

export default async function IssuePage({ params }: Props) {
  const issue = await getIssue((await params).slug);
  if (!issue) notFound();
  return (
    <div className="pt-24 pb-20 px-4 max-w-3xl mx-auto">
      <Link href="/newsletter" className="text-sm opacity-70">← All issues</Link>
      <h1 className="my-6 text-4xl font-bold">{issue.subject}</h1>
      <ArticleBody doc={issue.content} />
      <div className="mt-12 border-t border-stone-200 pt-8"><NewsletterForm /></div>
    </div>
  );
}
