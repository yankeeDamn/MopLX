import { Resend } from "resend";

// Initialize Resend client lazily to avoid build-time errors
let resend: Resend | null = null;

function getResendClient(): Resend | null {
  if (!process.env.RESEND_API_KEY) {
    return null;
  }
  if (!resend) {
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  return resend;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  headers?: Record<string, string>;
}

export const emailFrom = () => process.env.EMAIL_FROM || "MopLX <onboarding@resend.dev>";

/** Without an API key, development logs the email and production reports failure. */
export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY) || process.env.NODE_ENV !== "production";
}

export async function sendEmail(message: SendEmailOptions): Promise<boolean> {
  const client = getResendClient();
  if (!client) {
    if (process.env.NODE_ENV === "production") {
      console.error("RESEND_API_KEY is not set; email not sent.");
      return false;
    }
    console.log(`📧 [dev] To: ${message.to}\n  Subject: ${message.subject}\n${message.html}`);
    return true;
  }
  try {
    const { error } = await client.emails.send({ from: emailFrom(), ...message });
    if (error) console.error("Failed to send email:", error);
    return !error;
  } catch (error) {
    console.error("Email sending error:", error);
    return false;
  }
}

/**
 * Sends up to 100 emails in one request. The idempotency key makes a retry of
 * the same batch harmless. Returns one provider id per message.
 */
export async function sendBatch(messages: SendEmailOptions[], idempotencyKey: string): Promise<(string | null)[]> {
  const client = getResendClient();
  if (!client) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    messages.forEach((m) => console.log(`📧 [dev] To: ${m.to} | ${m.subject}`));
    return messages.map(() => null);
  }
  const { data, error } = await client.batch.send(
    messages.map((m) => ({ from: emailFrom(), ...m })),
    { idempotencyKey },
  );
  if (error) throw new Error(error.message);
  return messages.map((_, i) => data?.data?.[i]?.id ?? null);
}
