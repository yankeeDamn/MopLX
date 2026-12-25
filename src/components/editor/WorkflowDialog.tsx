"use client";

import { useState } from "react";
import Modal from "./Modal";
import { parseWorkflow, workflowHtml } from "@/lib/content/workflow";
import { workflowGif } from "@/lib/content/gif";
import { uploadMedia } from "@/lib/media-client";
import type { Workflow, WorkflowStep } from "@/lib/content/types";

const newStep = (label: string): WorkflowStep => ({ id: crypto.randomUUID().slice(0, 8), label, detail: "", next: [] });

function starter(): Workflow {
  const [a, b, c] = [newStep("Commit"), newStep("Build and test"), newStep("Deploy")];
  a.next = [b.id];
  b.next = [c.id];
  return { title: "", animation: "reveal", steps: [a, b, c] };
}

export default function WorkflowDialog({ initial, onSave, onClose }: {
  initial: unknown;
  onSave: (data: Workflow, gif: string) => void;
  onClose: () => void;
}) {
  const [wf, setWf] = useState<Workflow>(() => (initial ? parseWorkflow(initial) : starter()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setStep = (id: string, patch: Partial<WorkflowStep>) =>
    setWf((w) => ({ ...w, steps: w.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

  function addStep() {
    setWf((w) => {
      const step = newStep(`Step ${w.steps.length + 1}`);
      const steps = w.steps.map((s, i) => (i === w.steps.length - 1 ? { ...s, next: [...s.next, step.id] } : s));
      return { ...w, steps: [...steps, step] };
    });
  }

  function removeStep(id: string) {
    setWf((w) => {
      const gone = w.steps.find((s) => s.id === id)!;
      // Reconnect whatever led here to whatever came after.
      const steps = w.steps.filter((s) => s.id !== id).map((s) =>
        s.next.includes(id) ? { ...s, next: [...new Set([...s.next.filter((n) => n !== id), ...gone.next])] } : s);
      return { ...w, steps };
    });
  }

  function move(i: number, by: number) {
    setWf((w) => {
      const steps = [...w.steps];
      [steps[i], steps[i + by]] = [steps[i + by], steps[i]];
      // Links always point downwards.
      const at = new Map(steps.map((s, n) => [s.id, n]));
      return { ...w, steps: steps.map((s, n) => ({ ...s, next: s.next.filter((id) => at.get(id)! > n) })) };
    });
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const file = new File([workflowGif(wf)], "workflow.gif", { type: "image/gif" });
      const media = await uploadMedia(file, wf.title);
      onSave(wf, media.url);
    } catch (e) {
      setError(`Could not create the email image: ${(e as Error).message}`);
      setSaving(false);
    }
  }

  const field = "rounded border border-stone-300 px-2 py-1 text-sm";
  return (
    <Modal title="Animated workflow" onClose={onClose}>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <div className="mb-3 flex gap-2">
            <input className={`${field} flex-1`} value={wf.title} placeholder="Title" aria-label="Workflow title" onChange={(e) => setWf({ ...wf, title: e.target.value })} />
            <select className={field} aria-label="Animation" value={wf.animation} onChange={(e) => setWf({ ...wf, animation: e.target.value as Workflow["animation"] })}>
              <option value="reveal">Steps appear in turn</option>
              <option value="flow">Dots flow along arrows</option>
            </select>
          </div>
          <ol className="space-y-3">
            {wf.steps.map((s, i) => (
              <li key={s.id} className="rounded-lg border border-stone-200 p-2">
                <div className="flex gap-1">
                  <input className={`${field} flex-1`} value={s.label} maxLength={60} aria-label={`Step ${i + 1} name`} onChange={(e) => setStep(s.id, { label: e.target.value })} />
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="px-1 disabled:opacity-30">↑</button>
                  <button type="button" disabled={i === wf.steps.length - 1} onClick={() => move(i, 1)} aria-label="Move down" className="px-1 disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => removeStep(s.id)} aria-label="Remove step" className="px-1 text-red-600">✕</button>
                </div>
                <input className={`${field} mt-1 w-full`} value={s.detail} maxLength={80} placeholder="Detail (optional)" aria-label={`Step ${i + 1} detail`} onChange={(e) => setStep(s.id, { detail: e.target.value })} />
                {i < wf.steps.length - 1 && (
                  <fieldset className="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-600">
                    <legend className="float-left mr-2">Arrows to:</legend>
                    {wf.steps.slice(i + 1).map((t) => (
                      <label key={t.id} className="flex items-center gap-1">
                        <input type="checkbox" checked={s.next.includes(t.id)} onChange={(e) => setStep(s.id, { next: e.target.checked ? [...s.next, t.id] : s.next.filter((n) => n !== t.id) })} />
                        {t.label || "Untitled"}
                      </label>
                    ))}
                  </fieldset>
                )}
              </li>
            ))}
          </ol>
          <button type="button" onClick={addStep} disabled={wf.steps.length >= 30} className="mt-3 text-sm font-semibold text-amber-700">+ Add step</button>
        </div>
        <div>
          <p className="mb-2 text-xs text-stone-500">Live preview</p>
          <div className="article" dangerouslySetInnerHTML={{ __html: workflowHtml(wf, "editor") }} />
        </div>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg border border-stone-300 px-4 py-2 text-sm">Cancel</button>
        <button type="button" onClick={save} disabled={saving || !wf.steps.length} className="rounded-lg bg-stone-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Saving…" : "Save workflow"}
        </button>
      </div>
    </Modal>
  );
}
