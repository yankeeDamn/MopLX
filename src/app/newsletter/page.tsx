import Link from "next/link";
import type { Metadata } from "next";
import NewsletterForm from "@/components/NewsletterForm";
import { listIssues } from "@/lib/public-content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Newsletter - MopLX" };

export default async function NewsletterArchive() {
  const issues = await listIssues();
  return (
    <div className="pt-24 pb-20 px-4 max-w-3xl mx-auto">
      <h1 className="text-4xl font-bold">Newsletter</h1>
      <div className="my-6"><NewsletterForm /></div>
      {issues.length === 0 && <p className="opacity-70">No issues yet.</p>}
      <ul className="divide-y divide-stone-200">
        {issues.map((i) => (
          <li key={i.slug} className="py-5">
            <Link href={`/newsletter/${i.slug}`} className="text-xl font-semibold hover:underline">{i.subject}</Link>
            <p className="opacity-70">{i.preheader}</p>
            {i.sent_at && <p className="text-sm opacity-60">{new Date(i.sent_at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Asia/Kolkata" })}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
