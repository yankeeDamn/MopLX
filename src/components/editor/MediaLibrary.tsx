"use client";

import { useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { deleteMedia, uploadMedia } from "@/lib/media-client";
import type { Media } from "@/types/database";

/** Upload, reuse, caption and delete files. `onPick` turns it into a chooser. */
export default function MediaLibrary({ onPick, only }: { onPick?: (m: Media) => void; only?: "image" | "video" }) {
  const [items, setItems] = useState<Media[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    let query = createSupabaseBrowserClient().from("media").select("*").order("created_at", { ascending: false }).limit(200);
    if (only) query = query.eq("type", only);
    const { data, error } = await query;
    if (error) setError(error.message);
    else setItems(data ?? []);
  }, [only]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  async function upload(files: FileList | File[]) {
    setBusy(true);
    setError("");
    try {
      for (const file of Array.from(files)) await uploadMedia(file);
    } catch (e) {
      setError((e as Error).message);
    }
    await load();
    setBusy(false);
  }

  async function saveAlt(m: Media, alt: string) {
    if (alt === m.alt) return;
    const { error } = await createSupabaseBrowserClient().from("media").update({ alt }).eq("id", m.id);
    if (error) setError(error.message);
    else setItems((list) => list.map((x) => (x.id === m.id ? { ...x, alt } : x)));
  }

  async function remove(m: Media) {
    if (!confirm(`Delete ${m.filename}? Articles and sent emails that use it will show a broken image.`)) return;
    try {
      await deleteMedia(m);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div>
      <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files); }}
        className="mb-4 block cursor-pointer rounded-xl border-2 border-dashed border-stone-300 p-6 text-center text-sm text-stone-600 hover:border-stone-500">
        {busy ? "Uploading…" : "Drop files here or click to upload"}
        <input type="file" multiple hidden disabled={busy}
          accept={only === "video" ? "video/mp4,video/webm,video/ogg" : only === "image" ? "image/jpeg,image/png,image/gif,image/webp" : "image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm,video/ogg"}
          onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
      </label>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      {items.length === 0 && !busy && <p className="text-sm text-stone-500">Nothing uploaded yet.</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((m) => (
          <li key={m.id} className="rounded-lg border border-stone-200 p-2">
            {m.type === "video" ? <video src={m.url} className="h-28 w-full object-cover" muted /> : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.url} alt={m.alt} loading="lazy" className="h-28 w-full object-cover" />
            )}
            <input defaultValue={m.alt} onBlur={(e) => saveAlt(m, e.target.value)} placeholder="Describe it (alt text)" aria-label={`Alt text for ${m.filename}`}
              className="mt-2 w-full rounded border border-stone-200 px-2 py-1 text-xs" />
            <div className="mt-2 flex justify-between text-xs">
              {onPick && <button type="button" onClick={() => onPick(m)} className="font-semibold text-amber-700">Insert</button>}
              <button type="button" onClick={() => remove(m)} className="text-red-600">Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
