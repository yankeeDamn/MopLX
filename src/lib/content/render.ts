import type { Doc, Node } from "./types";
import { escapeHtml, safeUrl } from "./url";
import { layoutWorkflow, parseWorkflow, workflowHtml, workflowSummary } from "./workflow";

/**
 * Turns an editor document into HTML for the web or for email. Only known node
 * and mark types are emitted and every value is escaped, so stored JSON can
 * never inject markup.
 */
type Options = { email?: boolean; webUrl?: string };

const EMAIL_STYLE: Record<string, string> = {
  p: "margin:0 0 16px;font-size:16px;line-height:1.6;",
  h2: "margin:28px 0 12px;font-size:22px;line-height:1.3;",
  h3: "margin:24px 0 10px;font-size:18px;line-height:1.3;",
  ul: "margin:0 0 16px;padding-left:22px;",
  ol: "margin:0 0 16px;padding-left:22px;",
  li: "margin:0 0 6px;font-size:16px;line-height:1.6;",
  blockquote: "margin:0 0 16px;padding:4px 16px;border-left:4px solid #d97706;color:#57534e;",
  pre: "margin:0 0 16px;padding:14px;background:#1c1917;color:#f5f5f4;border-radius:8px;font-size:13px;white-space:pre-wrap;word-break:break-word;",
  table: "width:100%;border-collapse:collapse;margin:0 0 16px;",
  th: "border:1px solid #e7e5e4;padding:8px;text-align:left;",
  td: "border:1px solid #e7e5e4;padding:8px;",
  a: "color:#b45309;",
};

export function renderDoc(doc: Doc | null | undefined, options: Options = {}): string {
  let workflows = 0;
  const style = (tag: string) => (options.email && EMAIL_STYLE[tag] ? ` style="${EMAIL_STYLE[tag]}"` : "");
  const absolute = (url: unknown) => {
    const safe = safeUrl(url);
    return options.email && safe.startsWith("/") ? `${new URL(options.webUrl || "http://localhost:3000").origin}${safe}` : safe;
  };
  const children = (n: Node) => (n.content ?? []).map(render).join("");
  const wrap = (tag: string, n: Node) => `<${tag}${style(tag)}>${children(n)}</${tag}>`;

  function text(n: Node): string {
    let out = escapeHtml(n.text);
    for (const mark of n.marks ?? []) {
      if (mark.type === "bold") out = `<strong>${out}</strong>`;
      else if (mark.type === "italic") out = `<em>${out}</em>`;
      else if (mark.type === "strike") out = `<s>${out}</s>`;
      else if (mark.type === "underline") out = `<u>${out}</u>`;
      else if (mark.type === "code") out = `<code>${out}</code>`;
      else if (mark.type === "link") {
        const href = absolute(mark.attrs?.href);
        if (href) out = `<a href="${escapeHtml(href)}"${style("a")} rel="noopener noreferrer">${out}</a>`;
      }
    }
    return out;
  }

  function figure(src: string, alt: string, caption: string, width = 536): string {
    const img = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${options.email ? ` style="display:block;width:100%;max-width:${width}px;height:auto;margin:0 auto;border-radius:8px;" width="${width}"` : ' loading="lazy"'}>`;
    if (options.email) {
      return `<div style="margin:0 0 16px;">${img}${caption ? `<p style="margin:6px 0 0;font-size:13px;color:#78716c;text-align:center;">${escapeHtml(caption)}</p>` : ""}</div>`;
    }
    return `<figure>${img}${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}</figure>`;
  }

  function render(n: Node): string {
    switch (n.type) {
      case "text": return text(n);
      case "paragraph": return wrap("p", n);
      // The page title is the only h1.
      case "heading": return wrap(Number(n.attrs?.level) >= 3 ? "h3" : "h2", n);
      case "bulletList": return wrap("ul", n);
      case "orderedList": return wrap("ol", n);
      case "listItem": return wrap("li", n);
      case "blockquote": return wrap("blockquote", n);
      case "codeBlock": return `<pre${style("pre")}><code>${children(n)}</code></pre>`;
      case "hardBreak": return "<br>";
      case "horizontalRule": return "<hr>";
      case "table": return `<table${style("table")}><tbody>${children(n)}</tbody></table>`;
      case "tableRow": return `<tr>${children(n)}</tr>`;
      case "tableHeader": return wrap("th", n);
      case "tableCell": return wrap("td", n);
      case "image": {
        const src = absolute(n.attrs?.src);
        return src ? figure(src, String(n.attrs?.alt ?? ""), String(n.attrs?.title ?? "")) : "";
      }
      case "video": {
        const src = absolute(n.attrs?.src);
        if (!src) return "";
        return options.email
          ? `<p${style("p")}><a href="${escapeHtml(src)}"${style("a")}>▶ Watch the video</a></p>`
          : `<video src="${escapeHtml(src)}" controls preload="metadata"></video>`;
      }
      case "button": {
        const href = absolute(n.attrs?.href);
        if (!href) return "";
        const css = "display:inline-block;background:#0c0a09;color:#ffffff;padding:12px 26px;border-radius:9999px;text-decoration:none;font-weight:600;";
        return `<p style="text-align:center;margin:24px 0;"><a href="${escapeHtml(href)}" style="${css}">${escapeHtml(n.attrs?.label)}</a></p>`;
      }
      case "workflow": {
        const data = n.attrs?.data;
        if (!options.email) return workflowHtml(data, String(++workflows));
        const wf = parseWorkflow(data);
        if (!wf.steps.length) return "";
        const gif = absolute(n.attrs?.gif);
        const body = gif
          ? figure(gif, workflowSummary(wf), wf.title, Math.min(536, layoutWorkflow(wf).width))
          : `<p${style("p")}><strong>${escapeHtml(wf.title)}</strong></p><ol${style("ol")}>${wf.steps.map((s) => `<li${style("li")}>${escapeHtml(s.label)}</li>`).join("")}</ol>`;
        const link = safeUrl(options.webUrl);
        return body + (link ? `<p style="margin:0 0 16px;font-size:13px;text-align:center;"><a href="${escapeHtml(link)}"${style("a")}>See the animated version</a></p>` : "");
      }
      default: return children(n);
    }
  }

  return (doc?.content ?? []).map(render).join("\n");
}
