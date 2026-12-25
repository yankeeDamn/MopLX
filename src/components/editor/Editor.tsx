"use client";

import { EditorContent, useEditor, useEditorState, type Editor as TiptapEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { marked } from "marked";
import { useRef, useState } from "react";
import Modal from "./Modal";
import MediaLibrary from "./MediaLibrary";
import { ButtonNode, VideoNode, WorkflowNode } from "./nodes";
import { uploadMedia } from "@/lib/media-client";
import { safeUrl } from "@/lib/content/url";
import type { Doc } from "@/lib/content/types";

/** Converts an older Markdown article so it can be edited visually. */
export const markdownToHtml = (markdown: string) => marked.parse(markdown.trim(), { async: false });

export default function Editor({ initial, onChange }: { initial: Doc | string; onChange: (doc: Doc) => void }) {
  const [picker, setPicker] = useState(false);
  const [status, setStatus] = useState("");
  const editorRef = useRef<TiptapEditor | null>(null);

  async function insertFiles(files: File[], at?: number) {
    setStatus("Uploading…");
    try {
      for (const file of files) {
        const media = await uploadMedia(file);
        const node = media.type === "video"
          ? { type: "video", attrs: { src: media.url } }
          : { type: "image", attrs: { src: media.url, alt: media.alt } };
        const chain = editorRef.current!.chain().focus();
        (at === undefined ? chain.insertContent(node) : chain.insertContentAt(at, node)).run();
      }
      setStatus("");
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } }),
      Image,
      TableKit,
      WorkflowNode,
      ButtonNode,
      VideoNode,
    ],
    content: initial,
    onCreate: ({ editor }) => { editorRef.current = editor; },
    onUpdate: ({ editor }) => onChange(editor.getJSON() as Doc),
    editorProps: {
      attributes: { class: "article prose prose-stone max-w-none min-h-[24rem] p-4 focus:outline-none", "aria-label": "Body" },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (!files.length) return false;
        insertFiles(files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (moved || !files.length) return false;
        event.preventDefault();
        insertFiles(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
    },
  });

  const image = useEditorState({
    editor,
    selector: ({ editor }) => (editor?.isActive("image") ? (editor.getAttributes("image") as { alt?: string; title?: string }) : null),
  });

  if (!editor) return <p className="p-4 text-sm text-stone-500">Loading editor…</p>;
  const chain = () => editor.chain().focus();

  function link() {
    const url = prompt("Link address (leave empty to remove)", editor!.getAttributes("link").href ?? "https://");
    if (url === null) return;
    if (!url.trim()) chain().unsetLink().run();
    else if (safeUrl(url)) chain().extendMarkRange("link").setLink({ href: safeUrl(url) }).run();
    else alert("Use an address that starts with https://");
  }

  function button() {
    const label = prompt("Button text", "Read more");
    if (!label) return;
    const href = safeUrl(prompt("Button link", "https://") ?? "");
    if (href) chain().insertContent({ type: "button", attrs: { label, href } }).run();
    else alert("Use an address that starts with https://");
  }

  const tools: [string, () => void, string?][] = [
    ["Bold", () => chain().toggleBold().run(), "bold"],
    ["Italic", () => chain().toggleItalic().run(), "italic"],
    ["H2", () => chain().toggleHeading({ level: 2 }).run()],
    ["H3", () => chain().toggleHeading({ level: 3 }).run()],
    ["• List", () => chain().toggleBulletList().run(), "bulletList"],
    ["1. List", () => chain().toggleOrderedList().run(), "orderedList"],
    ["Quote", () => chain().toggleBlockquote().run(), "blockquote"],
    ["Code", () => chain().toggleCodeBlock().run(), "codeBlock"],
    ["Link", link, "link"],
    ["Divider", () => chain().setHorizontalRule().run()],
    ["Table", () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
    ["Image / video", () => setPicker(true)],
    ["Button", button],
    ["Animated workflow", () => chain().insertContent({ type: "workflow" }).run()],
    ["Undo", () => chain().undo().run()],
    ["Redo", () => chain().redo().run()],
  ];

  return (
    <div className="rounded-xl border border-stone-300 bg-white text-stone-900">
      <div role="toolbar" aria-label="Formatting" className="sticky top-16 z-10 flex flex-wrap gap-1 rounded-t-xl border-b border-stone-200 bg-stone-50 p-2">
        {tools.map(([label, run, mark]) => (
          <button key={label} type="button" onClick={run}
            className={`rounded px-2 py-1 text-sm hover:bg-stone-200 ${mark && editor.isActive(mark) ? "bg-stone-200 font-semibold" : ""}`}>
            {label}
          </button>
        ))}
      </div>
      {image && (
        <div className="flex flex-wrap gap-2 border-b border-stone-200 bg-amber-50 p-2 text-sm">
          <input value={image.alt ?? ""} placeholder="Alt text (describe the image)" aria-label="Image alt text" className="flex-1 rounded border border-stone-300 px-2 py-1"
            onChange={(e) => editor.commands.updateAttributes("image", { alt: e.target.value })} />
          <input value={image.title ?? ""} placeholder="Caption (optional)" aria-label="Image caption" className="flex-1 rounded border border-stone-300 px-2 py-1"
            onChange={(e) => editor.commands.updateAttributes("image", { title: e.target.value })} />
        </div>
      )}
      {status && <p role="status" className="px-4 pt-2 text-sm text-amber-700">{status}</p>}
      <EditorContent editor={editor} />
      {picker && (
        <Modal title="Media library" onClose={() => setPicker(false)}>
          <MediaLibrary onPick={(m) => {
            chain().insertContent(m.type === "video" ? { type: "video", attrs: { src: m.url } } : { type: "image", attrs: { src: m.url, alt: m.alt } }).run();
            setPicker(false);
          }} />
        </Modal>
      )}
    </div>
  );
}
