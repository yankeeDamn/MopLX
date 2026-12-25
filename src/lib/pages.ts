import { escapeHtml } from "@/lib/content/url";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Small standalone page for email links. Changes happen only on POST, because
 * mail scanners open every link in a message.
 */
export function emailLinkPage(title: string, text: string, button?: { action: string; label: string }, status = 200) {
  const form = button
    ? `<form method="post" action="${escapeHtml(button.action)}"><button style="background:#0c0a09;color:#fff;border:0;border-radius:999px;padding:12px 24px;font-size:15px;cursor:pointer">${escapeHtml(button.label)}</button></form>`
    : `<p><a href="/">Go to MopLX</a></p>`;
  return new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:64px 24px;color:#1c1917"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p>${form}</body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}
