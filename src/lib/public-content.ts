import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { resources as staticResources } from "@/lib/resources";
import type { Resource } from "@/types/database";

/**
 * Everything public pages read goes through here. It runs on the server with
 * the service role, so drafts and paid text are filtered in this one place.
 */
const configured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export type ResourceSummary = Omit<Resource, "content" | "content_json">;
const SUMMARY =
  "id,slug,title,description,category,type,image,published_at,read_time,price,is_published,author_email,featured,views,created_at,updated_at";

// Sample content, shown only until a database is connected.
const samples = (): Resource[] =>
  staticResources.map((r) => ({
    id: "", slug: r.slug, title: r.title, description: r.description, category: r.category, type: r.type,
    image: "", content: r.type === "paid" ? "" : r.content, content_json: null, published_at: r.publishedAt,
    read_time: r.readTime, price: r.price ?? null, is_published: true, author_email: null, featured: false,
    views: 0, created_at: r.publishedAt, updated_at: r.publishedAt,
  }));

export async function listResources(): Promise<ResourceSummary[]> {
  if (!configured()) return samples();
  const { data, error } = await createSupabaseAdminClient()
    .from("resources").select(SUMMARY).eq("is_published", true).order("published_at", { ascending: false });
  if (error) console.error("Failed to list resources:", error.message);
  return (data ?? []) as unknown as ResourceSummary[];
}

export async function getResource(slug: string): Promise<Resource | null> {
  if (!configured()) return samples().find((r) => r.slug === slug) ?? null;
  const { data, error } = await createSupabaseAdminClient()
    .from("resources").select("*").eq("slug", slug).eq("is_published", true).maybeSingle();
  if (error) console.error("Failed to read resource:", error.message);
  if (!data) return null;
  return data.type === "paid" ? { ...data, content: "", content_json: null } : data;
}

export async function listIssues() {
  if (!configured()) return [];
  const { data, error } = await createSupabaseAdminClient()
    .from("issues").select("slug,subject,preheader,sent_at")
    .eq("status", "sent").eq("show_on_web", true).order("sent_at", { ascending: false });
  if (error) console.error("Failed to list issues:", error.message);
  return data ?? [];
}

export async function getIssue(slug: string) {
  if (!configured()) return null;
  const { data } = await createSupabaseAdminClient()
    .from("issues").select("*").eq("slug", slug).eq("show_on_web", true).in("status", ["sending", "sent"]).maybeSingle();
  return data;
}
