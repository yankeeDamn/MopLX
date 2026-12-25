import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { issueEmailHtml } from "@/lib/content/email";
import { siteUrl } from "@/lib/content/url";
import { sendBatch } from "@/lib/email";

export function unsubscribeUrl(token: string) {
  return `${siteUrl()}/api/unsubscribe?token=${token}`;
}

/** Sends queued batches until the issue is finished or the time budget is used. */
export async function processIssue(issueId: string, budgetMs = 40_000): Promise<{ done: boolean; error?: string }> {
  const db = createSupabaseAdminClient();
  const { data: issue, error } = await db.from("issues").select("*").eq("id", issueId).single();
  if (error || !issue) return { done: false, error: "Issue not found" };
  if (issue.status !== "sending") return { done: true };

  const started = Date.now();
  while (Date.now() - started < budgetMs) {
    const { data: batch, error: claimError } = await db.rpc("claim_issue_batch", { p_issue: issueId });
    if (claimError) return { done: false, error: claimError.message };
    if (!batch?.length) return finish(issueId);

    const messages = batch.map((r) => {
      const url = unsubscribeUrl(r.unsubscribe_token);
      return {
        to: r.email,
        subject: issue.subject,
        html: issueEmailHtml(issue, url),
        headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      };
    });
    const ids = batch.map((r) => r.send_id);
    try {
      const providerIds = await sendBatch(messages, `issue-${issueId}-batch-${batch[0].batch}`);
      const sentAt = new Date().toISOString();
      const results = await Promise.all(
        ids.map((id, i) =>
          db.from("issue_sends").update({ status: "sent", sent_at: sentAt, provider_id: providerIds[i], error: null }).eq("id", id),
        ),
      );
      const failed = results.find((r) => r.error);
      // Rows left as "sending" are retried later with the same key.
      if (failed?.error) return { done: false, error: failed.error.message };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Send failed";
      await db.from("issue_sends").update({ status: "failed", error: message }).in("id", ids);
      console.error(`[newsletter] batch failed for issue ${issueId}: ${message}`);
    }
    // Stay under the provider's request rate limit.
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  return { done: false };
}

async function finish(issueId: string): Promise<{ done: boolean; error?: string }> {
  const db = createSupabaseAdminClient();
  const { data } = await db.rpc("issue_stats", { p_issue: issueId });
  const stats = data?.[0];
  // Another worker still holds a batch.
  if (stats && Number(stats.pending) > 0) return { done: false };
  const allFailed = stats && Number(stats.failed) > 0 && Number(stats.sent) === 0;
  await db
    .from("issues")
    .update({ status: allFailed ? "failed" : "sent", sent_at: allFailed ? null : new Date().toISOString() })
    .eq("id", issueId)
    .eq("status", "sending");
  return { done: true };
}

/** Queues an issue for every active subscriber. */
export async function queueIssue(issueId: string): Promise<{ queued: number } | { error: string }> {
  const db = createSupabaseAdminClient();
  const { data, error } = await db.rpc("queue_issue", { p_issue: issueId });
  if (error) return { error: error.message };
  if (data === -1) return { error: "This issue is already being sent or was sent." };
  return { queued: data ?? 0 };
}
