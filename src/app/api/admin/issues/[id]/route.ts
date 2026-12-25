import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isAdmin } from "@/lib/supabase/server";
import { issueEmailHtml } from "@/lib/content/email";
import { emailConfigured, sendEmail } from "@/lib/email";
import { processIssue, queueIssue, unsubscribeUrl } from "@/lib/newsletter";

export const maxDuration = 60;

const fail = (message: string, status = 400) => NextResponse.json({ message }, { status });

/** Actions that need the service role or the email key: test, send, continue. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return fail("Unauthorized.", 401);
  // Browsers send Origin on cross-site POSTs; refuse anything from elsewhere.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return fail("Cross-site request.", 403);

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail("Invalid issue id.");
  const body = (await request.json().catch(() => ({}))) as { action?: string; to?: string };

  const db = createSupabaseAdminClient();
  const { data: issue } = await db.from("issues").select("*").eq("id", id).single();
  if (!issue) return fail("Issue not found.", 404);
  if (!emailConfigured()) return fail("RESEND_API_KEY is not set, so email can't be sent.", 503);

  if (body.action === "test") {
    const to = String(body.to ?? "").trim();
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) return fail("Enter one valid email address.");
    const ok = await sendEmail({
      to,
      subject: `[Test] ${issue.subject}`,
      html: issueEmailHtml(issue, unsubscribeUrl("00000000-0000-0000-0000-000000000000")),
    });
    return ok ? NextResponse.json({ message: `Test sent to ${to}.` }) : fail("The email provider refused the test.", 502);
  }

  if (body.action === "send") {
    if (!issue.subject.trim() || !issue.content?.content?.length) return fail("Add a subject and some content first.");
    const { count } = await db.from("subscribers").select("id", { count: "exact", head: true })
      .eq("confirmed", true).is("unsubscribed_at", null);
    if (!count) return fail("There are no confirmed subscribers yet.", 409);
    const queued = await queueIssue(id);
    if ("error" in queued) return fail(queued.error, 409);
  } else if (body.action === "retry") {
    // Same batch numbers mean the same idempotency keys, so nobody gets it twice.
    const { data: rows, error } = await db.from("issue_sends")
      .update({ status: "pending", error: null, claimed_at: null, first_claimed_at: null })
      .eq("issue_id", id).eq("status", "failed").neq("error", "Outcome unknown; not retried").select("id");
    if (error) return fail(error.message, 500);
    if (!rows?.length) return fail("There is nothing safe to retry.", 409);
    await db.from("issues").update({ status: "sending" }).eq("id", id);
  } else if (body.action !== "continue") {
    return fail("Unknown action.");
  }

  const result = await processIssue(id);
  if (result.error) return fail(result.error, 500);
  return NextResponse.json({ done: result.done });
}
