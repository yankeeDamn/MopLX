import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { IssueSend } from "@/types/database";

const COLUMNS = {
  "email.delivered": "delivered_at",
  "email.opened": "opened_at",
  "email.clicked": "clicked_at",
  "email.bounced": "bounced_at",
  "email.complained": "bounced_at",
} as const;

/** Delivery tracking. Every request must carry a valid Resend signature. */
export async function POST(request: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ message: "Not configured." }, { status: 503 });

  const payload = await request.text();
  let event: { type: string; data: { email_id?: string } };
  try {
    event = new Resend(process.env.RESEND_API_KEY || "re_unused").webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    }) as typeof event;
  } catch {
    return NextResponse.json({ message: "Invalid signature." }, { status: 401 });
  }

  const column = COLUMNS[event.type as keyof typeof COLUMNS];
  const emailId = event.data?.email_id;
  if (!column || !emailId) return NextResponse.json({ ok: true });

  const db = createSupabaseAdminClient();
  const { data, error } = await db
    .from("issue_sends")
    .update({ [column]: new Date().toISOString() } as Partial<IssueSend>)
    .eq("provider_id", emailId)
    .is(column, null)
    .select("subscriber_id");
  if (error) return NextResponse.json({ message: "Database error." }, { status: 500 });

  // Stop mailing addresses that bounce permanently or report spam.
  if (column === "bounced_at" && data?.length) {
    await db.from("subscribers").update({ unsubscribed_at: new Date().toISOString() })
      .eq("id", data[0].subscriber_id).is("unsubscribed_at", null);
  }
  return NextResponse.json({ ok: true });
}
