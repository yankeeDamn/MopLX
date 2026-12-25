import type { Workflow, WorkflowStep } from "./types";
import { escapeHtml } from "./url";

export const NODE_W = 220;
export const NODE_H = 64;
const GAP_X = 24;
const GAP_Y = 48;
const PAD = 16;
export const STEP_SECONDS = 0.9;

export type Placed = WorkflowStep & { x: number; y: number; level: number };
export type Edge = { from: Placed; to: Placed; points: [number, number][] };
export type Layout = { width: number; height: number; nodes: Placed[]; edges: Edge[]; levels: number };

/** Accepts untrusted JSON and returns a well-formed workflow. */
export function parseWorkflow(value: unknown): Workflow {
  const raw = (value ?? {}) as Partial<Workflow>;
  const steps = (Array.isArray(raw.steps) ? raw.steps : []).slice(0, 30).map((s, i) => ({
    id: String(s?.id ?? `s${i}`),
    label: String(s?.label ?? "").slice(0, 60),
    detail: String(s?.detail ?? "").slice(0, 80),
    next: Array.isArray(s?.next) ? s.next.map(String) : [],
  }));
  return { title: String(raw.title ?? "").slice(0, 100), animation: raw.animation === "flow" ? "flow" : "reveal", steps };
}

/** Top-to-bottom layout. Links only point to later steps, so there are no cycles. */
export function layoutWorkflow(wf: Workflow): Layout {
  const index = new Map(wf.steps.map((s, i) => [s.id, i]));
  const level = wf.steps.map(() => 0);
  wf.steps.forEach((s, i) => {
    for (const id of s.next) {
      const j = index.get(id);
      if (j !== undefined && j > i) level[j] = Math.max(level[j], level[i] + 1);
    }
  });
  const rows: number[][] = [];
  level.forEach((l, i) => (rows[l] ??= []).push(i));
  const widest = Math.max(1, ...rows.map((r) => r?.length ?? 0));
  const width = PAD * 2 + widest * NODE_W + (widest - 1) * GAP_X;
  const nodes: Placed[] = [];
  rows.forEach((row, l) => {
    const rowWidth = row.length * NODE_W + (row.length - 1) * GAP_X;
    row.forEach((i, k) => {
      nodes[i] = { ...wf.steps[i], level: l, x: (width - rowWidth) / 2 + k * (NODE_W + GAP_X), y: PAD + l * (NODE_H + GAP_Y) };
    });
  });
  const edges: Edge[] = [];
  nodes.forEach((from, i) => {
    for (const id of from.next) {
      const j = index.get(id);
      if (j === undefined || j <= i) continue;
      const to = nodes[j];
      const a: [number, number] = [from.x + NODE_W / 2, from.y + NODE_H];
      const b: [number, number] = [to.x + NODE_W / 2, to.y];
      const mid = b[1] - GAP_Y / 2;
      edges.push({ from, to, points: [a, [a[0], mid], [b[0], mid], b] });
    }
  });
  const height = PAD * 2 + rows.length * NODE_H + Math.max(0, rows.length - 1) * GAP_Y;
  return { width, height: Math.max(height, PAD * 2), nodes, edges, levels: rows.length };
}

export function truncate(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Plain-text summary used for alt text and as the no-image fallback. */
export function workflowSummary(wf: Workflow) {
  return `${wf.title || "Workflow"}: ${wf.steps.map((s) => s.label).join(" → ")}`;
}

/** Inline SVG with CSS-only animation and a CSS-only pause switch. */
export function workflowHtml(value: unknown, uid: string): string {
  const wf = parseWorkflow(value);
  if (!wf.steps.length) return "";
  const { width, height, nodes, edges, levels } = layoutWorkflow(wf);
  const cycle = (levels + 2) * STEP_SECONDS;
  const id = `wf-${uid}`;
  const pct = (s: number) => ((s / cycle) * 100).toFixed(2);

  const css =
    wf.animation === "reveal"
      ? Array.from({ length: levels }, (_, l) =>
          `@keyframes ${id}-l${l}{0%,${pct(l * STEP_SECONDS)}%{opacity:.15}${pct(l * STEP_SECONDS + 0.4)}%,100%{opacity:1}}` +
          `#${id} .l${l}{animation:${id}-l${l} ${cycle}s infinite}`,
        ).join("")
      : `@keyframes ${id}-dash{to{stroke-dashoffset:-24}}#${id} .flow{animation:${id}-dash .8s linear infinite}`;

  const edgeSvg = edges
    .map((e) => {
      const d = e.points.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
      const [x, y] = e.points[3];
      const flow = wf.animation === "flow" ? `<path class="flow" d="${d}" fill="none" stroke="#d97706" stroke-width="4" stroke-dasharray="4 20" stroke-linecap="round"/>` : "";
      return `<g class="l${e.to.level}"><path d="${d}" fill="none" stroke="#a8a29e" stroke-width="2"/>${flow}<path d="M${x - 5} ${y - 8}L${x} ${y}L${x + 5} ${y - 8}" fill="none" stroke="#a8a29e" stroke-width="2"/></g>`;
    })
    .join("");

  const nodeSvg = nodes
    .map((n) => {
      const cx = n.x + NODE_W / 2;
      const detail = n.detail ? `<text x="${cx}" y="${n.y + 46}" text-anchor="middle" font-size="11" fill="#57534e">${escapeHtml(truncate(n.detail, 34))}</text>` : "";
      return `<g class="l${n.level}"><rect x="${n.x}" y="${n.y}" width="${NODE_W}" height="${NODE_H}" rx="12" fill="#fffbeb" stroke="#d97706" stroke-width="2"/><text x="${cx}" y="${n.y + (n.detail ? 27 : 37)}" text-anchor="middle" font-size="14" font-weight="600" fill="#1c1917">${escapeHtml(truncate(n.label, 26))}</text>${detail}</g>`;
    })
    .join("");

  return `<figure class="wf not-prose"><input type="checkbox" id="${id}-p" class="wf-pause"><label for="${id}-p" class="wf-toggle">Pause animation</label><style>${css}</style><svg id="${id}" viewBox="0 0 ${width} ${height}" style="width:100%;max-width:${width}px;height:auto;margin:0 auto;display:block" role="img" aria-label="${escapeHtml(workflowSummary(wf))}">${edgeSvg}${nodeSvg}</svg>${wf.title ? `<figcaption>${escapeHtml(wf.title)}</figcaption>` : ""}</figure>`;
}
