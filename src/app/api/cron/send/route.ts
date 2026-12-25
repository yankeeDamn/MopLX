import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { processIssue, queueIssue } from "@/lib/newsletter";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Sends due scheduled issues and resumes unfinished ones. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }
  const db = createSupabaseAdminClient();
  const { data: due, error } = await db
    .from("issues").select("id").eq("status", "scheduled").lte("scheduled_at", new Date().toISOString());
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  const { count } = await db.from("subscribers").select("id", { count: "exact", head: true })
    .eq("confirmed", true).is("unsubscribed_at", null);
  // With nobody to mail, leave issues scheduled instead of marking them sent.
  if (count) for (const { id } of due ?? []) await queueIssue(id);

  const { data: sending } = await db.from("issues").select("id").eq("status", "sending");
  const started = Date.now();
  let processed = 0;
  for (const { id } of sending ?? []) {
    const left = 45_000 - (Date.now() - started);
    if (left < 5_000) break;
    await processIssue(id, left);
    processed++;
  }
  return NextResponse.json({ queued: due?.length ?? 0, processed });
}
