import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import ShareButtons from "@/components/ShareButtons";
import ResourceAnalyticsTracker from "@/components/ResourceAnalyticsTracker";
import ArticleBody from "@/components/ArticleBody";
import { getResource } from "@/lib/public-content";
import { siteUrl } from "@/lib/content/url";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resource = await getResource((await params).slug);
  if (!resource) return { title: "Not Found" };
  return {
    title: `${resource.title} - MopLX`,
    description: resource.description,
    openGraph: resource.image ? { images: [resource.image] } : undefined,
  };
}

export default async function ResourcePage({ params }: PageProps) {
  const { slug } = await params;
  const resource = await getResource(slug);
  if (!resource) notFound();

  return (
    <>
      {resource.id && <ResourceAnalyticsTracker resourceId={resource.id} />}
      <div className="pt-24 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <Link href="/resources" className="text-sm text-stone-500 hover:text-stone-950">← Back to Resources</Link>
          <header className="my-6">
            <p className="mb-3 text-sm text-stone-500">
              {resource.category} · {resource.read_time} ·{" "}
              {new Date(resource.published_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold">{resource.title}</h1>
            <p className="mt-4 text-lg opacity-80">{resource.description}</p>
          </header>
          {resource.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resource.image} alt="" className="mb-8 w-full rounded-xl" />
          )}
          <div className="mb-8">
            <ShareButtons url={`${siteUrl()}/resources/${slug}`} title={resource.title} description={resource.description} resourceId={resource.id || undefined} />
          </div>
          {resource.type === "paid" ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-8 text-center text-stone-900">
              <h2 className="text-xl font-semibold">Premium content{resource.price != null && ` · $${resource.price}`}</h2>
              <p className="mt-2 text-stone-600">Paid access isn&apos;t open yet.</p>
              <a href="mailto:contact@moplx.com?subject=Premium%20access" className="mt-5 inline-block rounded-full bg-stone-950 px-6 py-3 font-medium text-white">Join the waitlist</a>
            </div>
          ) : (
            <ArticleBody doc={resource.content_json} markdown={resource.content} />
          )}
        </div>
      </div>
    </>
  );
}
