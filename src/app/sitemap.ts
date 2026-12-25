import type { MetadataRoute } from "next";
import { listIssues, listResources } from "@/lib/public-content";

export const dynamic = "force-dynamic";

const baseUrl =
  process.env.NEXT_PUBLIC_BASE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://mop-lx.vercel.app");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [resources, issues] = await Promise.all([listResources(), listIssues()]);
  return [
    ...["", "/resources", "/newsletter", "/pricing", "/contact"].map((p) => ({ url: `${baseUrl}${p}` })),
    ...resources.map((r) => ({ url: `${baseUrl}/resources/${r.slug}`, lastModified: new Date(r.updated_at) })),
    ...issues.map((i) => ({ url: `${baseUrl}/newsletter/${i.slug}` })),
  ];
}
