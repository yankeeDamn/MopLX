import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { emailConfigured, sendEmail } from "@/lib/email";
import { escapeHtml, siteUrl } from "@/lib/content/url";

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
// Same answer for new and existing addresses, so nobody can probe the list.
const REPLY = "Check your inbox and click the link to confirm your subscription.";
const RESEND_AFTER_MS = 10 * 60 * 1000;

/** Double opt-in: the address joins the list only after the link is clicked. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: unknown };
  const email = typeof body.email === "string" ? body.email.toLowerCase().trim() : "";
  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return NextResponse.json({ message: "Please provide a valid email address." }, { status: 400 });
  }
  if (!emailConfigured()) {
    return NextResponse.json({ message: "Subscriptions are unavailable right now." }, { status: 503 });
  }
  const problem = () =>
    NextResponse.json({ message: "Something went wrong. Please try again later." }, { status: 500 });

  const db = createSupabaseAdminClient();
  const { data: existing, error: readError } = await db.from("subscribers").select("*").eq("email", email).maybeSingle();
  if (readError) return problem();

  let token = existing?.confirm_token;
  if (!existing) {
    const { data, error } = await db.from("subscribers").insert({ email }).select("confirm_token").single();
    if (error) return error.code === "23505" ? NextResponse.json({ message: REPLY }) : problem();
    token = data.confirm_token;
  } else {
    const active = existing.confirmed && !existing.unsubscribed_at;
    const recent = existing.confirm_sent_at && Date.now() - Date.parse(existing.confirm_sent_at) < RESEND_AFTER_MS;
    if (active || recent) return NextResponse.json({ message: REPLY });
  }

  const link = `${siteUrl()}/api/confirm?token=${token}`;
  const sent = await sendEmail({
    to: email,
    subject: "Confirm your MopLX subscription",
    html: `<p>Hi,</p><p>Click below to start receiving the MopLX newsletter.</p><p><a href="${escapeHtml(link)}">Confirm my subscription</a></p><p>If you didn't ask for this, ignore this email.</p>`,
  });
  if (!sent) return problem();
  await db.from("subscribers").update({ confirm_sent_at: new Date().toISOString() }).eq("email", email);
  return NextResponse.json({ message: REPLY });
}
