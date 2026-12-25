"use client";

import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import { useState } from "react";
import WorkflowDialog from "./WorkflowDialog";
import { workflowHtml } from "@/lib/content/workflow";

function WorkflowView({ node, updateAttributes, deleteNode, selected, getPos }: NodeViewProps) {
  // A freshly inserted block opens its editor straight away.
  const [open, setOpen] = useState(!node.attrs.data);
  return (
    <NodeViewWrapper className={`my-4 rounded-xl border p-3 ${selected ? "border-amber-600" : "border-stone-200"}`} contentEditable={false}>
      {node.attrs.data ? (
        <div dangerouslySetInnerHTML={{ __html: workflowHtml(node.attrs.data, `n${getPos()}`) }} />
      ) : <p className="text-sm text-stone-500">Empty workflow</p>}
      <div className="flex gap-3 text-sm">
        <button type="button" onClick={() => setOpen(true)} className="font-semibold text-amber-700">Edit workflow</button>
        <button type="button" onClick={deleteNode} className="text-red-600">Remove</button>
      </div>
      {open && (
        <WorkflowDialog initial={node.attrs.data}
          onClose={() => { setOpen(false); if (!node.attrs.data) deleteNode(); }}
          onSave={(data, gif) => { updateAttributes({ data, gif }); setOpen(false); }} />
      )}
    </NodeViewWrapper>
  );
}

export const WorkflowNode = Node.create({
  name: "workflow",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    data: {
      default: null,
      parseHTML: (el) => JSON.parse(el.getAttribute("data-workflow") || "null"),
      renderHTML: (a) => ({ "data-workflow": JSON.stringify(a.data) }),
    },
    gif: { default: "", parseHTML: (el) => el.getAttribute("data-gif") ?? "", renderHTML: (a) => ({ "data-gif": a.gif }) },
  }),
  parseHTML: () => [{ tag: "div[data-workflow]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes],
  addNodeView: () => ReactNodeViewRenderer(WorkflowView),
});

export const ButtonNode = Node.create({
  name: "button",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ label: { default: "Read more" }, href: { default: "" } }),
  parseHTML: () => [{ tag: "a[data-button]" }],
  renderHTML: ({ HTMLAttributes, node }) => [
    "a",
    mergeAttributes(HTMLAttributes, { "data-button": "", class: "not-prose my-4 block w-fit mx-auto rounded-full bg-stone-950 px-6 py-3 text-white" }),
    node.attrs.label,
  ],
});

export const VideoNode = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({ src: { default: "" } }),
  parseHTML: () => [{ tag: "video[src]" }],
  renderHTML: ({ HTMLAttributes }) => ["video", mergeAttributes(HTMLAttributes, { controls: "", preload: "metadata" })],
});
