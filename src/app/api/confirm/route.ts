import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { emailLinkPage, UUID } from "@/lib/pages";

const token = (request: Request) => new URL(request.url).searchParams.get("token") ?? "";
const invalid = () => emailLinkPage("Link not valid", "Please subscribe again to get a new link.", undefined, 404);

export async function GET(request: Request) {
  const t = token(request);
  if (!UUID.test(t)) return invalid();
  return emailLinkPage("Confirm subscription", "One click and you're in.", { action: `/api/confirm?token=${t}`, label: "Confirm" });
}

export async function POST(request: Request) {
  const t = token(request);
  if (!UUID.test(t)) return invalid();
  const { data, error } = await createSupabaseAdminClient()
    .from("subscribers")
    // A new token makes the link single-use.
    .update({ confirmed: true, unsubscribed_at: null, confirm_token: crypto.randomUUID() })
    .eq("confirm_token", t)
    .select("id");
  if (error || !data?.length) return invalid();
  return emailLinkPage("You're subscribed", "Watch your inbox for the next issue.");
}
