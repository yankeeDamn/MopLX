import { GIFEncoder, applyPalette, quantize } from "gifenc";
import type { Workflow } from "./types";
import { layoutWorkflow, NODE_H, NODE_W, truncate, type Edge, type Layout } from "./workflow";

/** Draws the workflow frame by frame for email, where CSS animation is unreliable. */
type Frame = { visible: number; progress: number | null; delay: number };

function alongPath(edge: Edge, t: number): [number, number] {
  const lengths = edge.points.slice(1).map((p, i) => Math.hypot(p[0] - edge.points[i][0], p[1] - edge.points[i][1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] && lengths[i] > 0) {
      const [a, b] = [edge.points[i], edge.points[i + 1]];
      return [a[0] + ((b[0] - a[0]) * left) / lengths[i], a[1] + ((b[1] - a[1]) * left) / lengths[i]];
    }
    left -= lengths[i];
  }
  return edge.points[edge.points.length - 1];
}

function draw(ctx: CanvasRenderingContext2D, layout: Layout, frame: Frame, scale: number) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, layout.width, layout.height);
  ctx.textAlign = "center";
  for (const edge of layout.edges) {
    ctx.globalAlpha = edge.to.level < frame.visible ? 1 : 0.15;
    ctx.strokeStyle = "#a8a29e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    edge.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    const [x, y] = edge.points[3];
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 8);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 5, y - 8);
    ctx.stroke();
    if (frame.progress !== null) {
      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.arc(...alongPath(edge, frame.progress), 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const node of layout.nodes) {
    ctx.globalAlpha = node.level < frame.visible ? 1 : 0.15;
    ctx.fillStyle = "#fffbeb";
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(node.x, node.y, NODE_W, NODE_H, 12);
    ctx.fill();
    ctx.stroke();
    const cx = node.x + NODE_W / 2;
    ctx.fillStyle = "#1c1917";
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText(truncate(node.label, 26), cx, node.y + (node.detail ? 27 : 37), NODE_W - 12);
    if (node.detail) {
      ctx.fillStyle = "#57534e";
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillText(truncate(node.detail, 34), cx, node.y + 46, NODE_W - 12);
    }
  }
}

export function workflowGif(wf: Workflow): Blob {
  const layout = layoutWorkflow(wf);
  const scale = Math.min(2, 1072 / layout.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(layout.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const all = layout.levels;

  // The first frame is the complete diagram: some mail apps only show that one.
  const frames: Frame[] = [{ visible: all, progress: null, delay: 2500 }];
  if (wf.animation === "reveal") {
    for (let v = 1; v <= all; v++) frames.push({ visible: v, progress: null, delay: 900 });
  } else {
    for (let i = 0; i < 16; i++) frames.push({ visible: all, progress: i / 15, delay: 110 });
  }

  const gif = GIFEncoder();
  let palette: number[][] | undefined;
  for (const frame of frames) {
    draw(ctx, layout, frame, scale);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    palette ??= quantize(data, 128);
    gif.writeFrame(applyPalette(data, palette), canvas.width, canvas.height, { palette, delay: frame.delay });
  }
  gif.finish();
  return new Blob([new Uint8Array(gif.bytes())], { type: "image/gif" });
}
