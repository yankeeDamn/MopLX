import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { UUID } from "@/lib/pages";

const PLATFORMS = ["facebook", "linkedin", "twitter", "reddit", "clipboard", "native"];

/** Records a view, share or click on a published article. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(body.resource_id ?? "");
  const type = body.event_type;
  if (!UUID.test(id) || (type !== "view" && type !== "share" && type !== "click")) {
    return NextResponse.json({ message: "Invalid event." }, { status: 400 });
  }
  const db = createSupabaseAdminClient();
  const { data } = await db.from("resources").select("id").eq("id", id).eq("is_published", true).maybeSingle();
  if (!data) return NextResponse.json({ message: "Not found." }, { status: 404 });

  const platform = PLATFORMS.includes(String(body.platform)) ? String(body.platform) : null;
  const { error } = await db.from("analytics").insert({ resource_id: id, event_type: type, platform });
  if (error) return NextResponse.json({ message: "Failed to track event." }, { status: 500 });
  if (type === "view") await db.rpc("increment_views", { resource_uuid: id });
  return NextResponse.json({ message: "Tracked." }, { status: 201 });
}
