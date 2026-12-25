import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { emailLinkPage, UUID } from "@/lib/pages";

const token = (request: Request) => new URL(request.url).searchParams.get("token") ?? "";
const invalid = () => emailLinkPage("Link not valid", "This unsubscribe link doesn't match a subscription.", undefined, 404);

export async function GET(request: Request) {
  const t = token(request);
  if (!UUID.test(t)) return invalid();
  return emailLinkPage("Unsubscribe", "Stop receiving the MopLX newsletter?", { action: `/api/unsubscribe?token=${t}`, label: "Unsubscribe" });
}

/** Also the target of the one-click List-Unsubscribe header (RFC 8058). */
export async function POST(request: Request) {
  const t = token(request);
  if (!UUID.test(t)) return invalid();
  const db = createSupabaseAdminClient();
  const { data, error } = await db.from("subscribers").select("id, unsubscribed_at").eq("unsubscribe_token", t).maybeSingle();
  if (error) return emailLinkPage("Something went wrong", "Please try the link again.", undefined, 500);
  if (!data) return invalid();
  if (!data.unsubscribed_at) {
    const { error: updateError } = await db.from("subscribers").update({ unsubscribed_at: new Date().toISOString() }).eq("id", data.id);
    if (updateError) return emailLinkPage("Something went wrong", "Please try the link again.", undefined, 500);
  }
  return emailLinkPage("Unsubscribed", "You won't get any more issues.");
}
