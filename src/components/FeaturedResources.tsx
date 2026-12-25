import Link from "next/link";
import ResourceCard from "./ResourceCard";
import { listResources } from "@/lib/public-content";

export default async function FeaturedResources() {
  // Already newest first; featured articles lead.
  const resources = await listResources();
  const sortedResources = [...resources].sort((a, b) => Number(b.featured) - Number(a.featured));

  const highlightedResources = sortedResources.slice(0, 4);
  const freeResources = sortedResources.filter((r) => r.type === "free");
  const paidResources = sortedResources.filter((r) => r.type === "paid");

  return (
    <section className="bg-white px-4 py-20 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-12 flex flex-col gap-4 text-center sm:text-left">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-stone-500">
            Get started with the best stories
          </p>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-stone-950 sm:text-4xl">
                Featured stories and premium handbooks.
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-stone-600 sm:mx-0">
                Recent tutorials, guides and handbooks from MopLX.
              </p>
            </div>
            <Link
              href="/resources"
              className="inline-flex items-center justify-center rounded-full border border-stone-300 px-6 py-3 text-sm font-semibold text-stone-700 transition-colors hover:border-stone-950 hover:text-stone-950"
            >
              View all resources
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-4">
          {highlightedResources.map((resource) => (
            <ResourceCard key={resource.slug} resource={resource} />
          ))}
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[2rem] border border-green-200 bg-green-50 p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-green-700">Free library</p>
            <h3 className="mt-3 text-2xl font-semibold text-stone-950">Open resources for readers who just joined.</h3>
            <p className="mt-3 text-stone-600">
              {freeResources.length} free tutorials, walkthroughs, and references are already available in the catalog.
            </p>
            <Link
              href="/resources"
              className="mt-6 inline-flex items-center text-sm font-semibold text-green-700 transition-colors hover:text-green-800"
            >
              Explore free content
              <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
          </div>

          <div className="rounded-[2rem] border border-amber-200 bg-amber-50 p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-amber-700">Premium track</p>
            <h3 className="mt-3 text-2xl font-semibold text-stone-950">Deep dives and paid handbooks for advanced readers.</h3>
            <p className="mt-3 text-stone-600">
              {paidResources.length} premium resources are positioned as the next step after readers sample the free material.
            </p>
            <Link
              href="/pricing"
              className="mt-6 inline-flex items-center text-sm font-semibold text-amber-700 transition-colors hover:text-amber-800"
            >
              See premium options
              <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
