import type { Issue } from "@/types/database";
import { renderDoc } from "./render";
import { escapeHtml, siteUrl } from "./url";

type EmailIssue = Pick<Issue, "slug" | "subject" | "preheader" | "content" | "show_on_web">;

export function issueEmailHtml(issue: EmailIssue, unsubscribeUrl: string): string {
  const webUrl = issue.show_on_web ? `${siteUrl()}/newsletter/${issue.slug}` : "";
  const body = renderDoc(issue.content, { email: true, webUrl: webUrl || siteUrl() });
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(issue.subject)}</title></head>
<body style="margin:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1c1917;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(issue.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;"><tr><td style="padding:32px;">
<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:.12em;color:#b45309;">MOPLX</p>
<h1 style="margin:0 0 24px;font-size:28px;line-height:1.25;">${escapeHtml(issue.subject)}</h1>
${body}
<hr style="border:none;border-top:1px solid #e7e5e4;margin:32px 0 16px;">
<p style="margin:0;font-size:12px;color:#78716c;text-align:center;">You're receiving this because you subscribed to the MopLX newsletter.<br>
${webUrl ? `<a href="${escapeHtml(webUrl)}" style="color:#78716c;">View in browser</a> &middot; ` : ""}<a href="${escapeHtml(unsubscribeUrl)}" style="color:#78716c;">Unsubscribe</a></p>
</td></tr></table></td></tr></table></body></html>`;
}
