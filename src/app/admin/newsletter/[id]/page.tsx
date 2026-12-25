"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Editor from "@/components/editor/Editor";
import Modal from "@/components/editor/Modal";
import ArticleBody from "@/components/ArticleBody";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { issueEmailHtml } from "@/lib/content/email";
import type { Issue, IssueStats, IssueVersion } from "@/types/database";

type Editable = Pick<Issue, "subject" | "preheader" | "content" | "show_on_web">;
const SAVE_DELAY = 1200;
const VERSION_EVERY = 5 * 60 * 1000;

export default function IssueEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [issue, setIssue] = useState<Issue | null>(null);
  const [saveState, setSaveState] = useState("Saved");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<null | "web" | "email">(null);
  const [phone, setPhone] = useState(false);
  const [versions, setVersions] = useState<IssueVersion[] | null>(null);
  const [stats, setStats] = useState<IssueStats | null>(null);
  const [testTo, setTestTo] = useState("");
  const [when, setWhen] = useState("");
  const [revision, setRevision] = useState(0); // remounts the editor after a restore

  const draft = useRef<Editable | null>(null);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saving = useRef<Promise<boolean>>(Promise.resolve(true));
  const lastVersion = useRef(0);

  const load = useCallback(async () => {
    const db = createSupabaseBrowserClient();
    const { data, error } = await db.from("issues").select("*").eq("id", id).single();
    if (error) return setNotice(error.message);
    draft.current = data;
    setIssue(data);
    if (!["draft", "scheduled"].includes(data.status)) {
      const { data: s } = await db.rpc("issue_stats", { p_issue: id });
      setStats(s?.[0] ?? null);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    createSupabaseBrowserClient().auth.getUser().then(({ data }) => setTestTo(data.user?.email ?? ""));
  }, [load]);

  /** Writes pending changes now. Saves run one after another, never in parallel. */
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    saving.current = saving.current.then(async () => {
      if (!dirty.current || !draft.current) return true;
      dirty.current = false;
      setSaveState("Saving…");
      const { subject, preheader, content, show_on_web } = draft.current;
      const db = createSupabaseBrowserClient();
      const { data, error } = await db.from("issues").update({ subject, preheader, content, show_on_web })
        .eq("id", id).in("status", ["draft", "scheduled"]).select("id");
      if (error || !data?.length) {
        dirty.current = true;
        setSaveState(`Not saved: ${error?.message ?? "this issue has already been sent"}`);
        return false;
      }
      if (Date.now() - lastVersion.current > VERSION_EVERY) {
        lastVersion.current = Date.now();
        await db.from("issue_versions").insert({ issue_id: id, subject, content });
      }
      setSaveState(dirty.current ? "Unsaved changes" : "Saved");
      return true;
    });
    return saving.current;
  }, [id]);

  function change(patch: Partial<Editable>) {
    draft.current = { ...draft.current!, ...patch };
    setIssue((i) => i && { ...i, ...patch });
    dirty.current = true;
    setSaveState("Unsaved changes");
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); flush(); };
  }, [flush]);

  async function call(action: string, extra: object = {}) {
    const res = await fetch(`/api/admin/issues/${id}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Request failed");
    return data as { message?: string; done?: boolean };
  }

  async function run(work: () => Promise<string>) {
    setBusy(true);
    setNotice("");
    try {
      if (!(await flush())) throw new Error("Save failed, so nothing was done.");
      setNotice(await work());
    } catch (e) {
      setNotice((e as Error).message);
    }
    setBusy(false);
  }

  const test = () => run(async () => (await call("test", { to: testTo })).message ?? "Sent.");

  const send = (action: "send" | "continue" | "retry") => {
    if (action === "send" && !confirm(`Send "${issue!.subject}" to all active subscribers now? This can't be undone.`)) return;
    run(async () => {
      if (action === "send") await createSupabaseBrowserClient().from("issue_versions").insert({ issue_id: id, subject: draft.current!.subject, content: draft.current!.content });
      try {
        let result = await call(action);
        for (let i = 0; !result.done && i < 30; i++) result = await call("continue");
        return result.done ? "Sending finished." : "Still sending. It continues on the next scheduled run.";
      } finally {
        await load();
      }
    });
  };

  const setSchedule = (at: string | null) => run(async () => {
    if (at) {
      if (!draft.current!.subject.trim() || !draft.current!.content.content?.length) throw new Error("Add a subject and some content first.");
      if (new Date(at).getTime() <= Date.now()) throw new Error("Pick a time in the future.");
    }
    const { data, error } = await createSupabaseBrowserClient().from("issues")
      .update({ status: at ? "scheduled" : "draft", scheduled_at: at ? new Date(at).toISOString() : null })
      .eq("id", id).in("status", ["draft", "scheduled"]).select("id");
    if (error || !data?.length) throw new Error(error?.message ?? "This issue can no longer be changed.");
    await load();
    return at ? "Scheduled." : "Schedule cancelled.";
  });

  async function openHistory() {
    await flush();
    const { data } = await createSupabaseBrowserClient().from("issue_versions").select("*").eq("issue_id", id).order("created_at", { ascending: false }).limit(30);
    setVersions(data ?? []);
  }

  async function restore(v: IssueVersion) {
    await flush();
    await createSupabaseBrowserClient().from("issue_versions").insert({ issue_id: id, subject: draft.current!.subject, content: draft.current!.content });
    change({ subject: v.subject, content: v.content });
    setRevision((r) => r + 1);
    setVersions(null);
  }

  async function remove() {
    if (!confirm("Delete this issue?")) return;
    dirty.current = false;
    clearTimeout(timer.current);
    const { error } = await createSupabaseBrowserClient().from("issues").delete().eq("id", id);
    if (error) setNotice(error.message);
    else router.push("/admin/newsletter");
  }

  if (!issue) return <p className="p-8">{notice || "Loading…"}</p>;
  const editable = issue.status === "draft" || issue.status === "scheduled";
  const input = "w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-stone-900";
  const btn = "rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium hover:bg-stone-100 disabled:opacity-50";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span role="status" className="mr-auto text-sm text-stone-500">{editable ? saveState : `Status: ${issue.status}`}</span>
        <button className={btn} onClick={() => setPreview("web")}>Preview</button>
        {editable && <button className={btn} onClick={openHistory}>History</button>}
        {editable && <button className={`${btn} text-red-600`} onClick={remove}>Delete</button>}
      </div>

      {issue.status === "scheduled" && issue.scheduled_at && (
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Scheduled for {new Date(issue.scheduled_at).toLocaleString()}. Edits made before then are included.
        </p>
      )}

      {editable ? (
        <>
          <div className="space-y-3">
            <input className={`${input} text-xl font-semibold`} placeholder="Subject" aria-label="Subject" value={issue.subject} onChange={(e) => change({ subject: e.target.value })} />
            <input className={input} placeholder="Preview text shown in the inbox" aria-label="Preview text" value={issue.preheader} onChange={(e) => change({ preheader: e.target.value })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={issue.show_on_web} onChange={(e) => change({ show_on_web: e.target.checked })} />
              Also publish on the website at /newsletter/{issue.slug}
            </label>
            <Editor key={revision} initial={issue.content} onChange={(content) => change({ content })} />
          </div>

          <div className="mt-6 space-y-3 rounded-xl border border-stone-200 p-4">
            <div className="flex flex-wrap gap-2">
              <input type="email" className={`${input} max-w-xs`} aria-label="Test email address" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
              <button className={btn} disabled={busy} onClick={test}>Send test</button>
            </div>
            <div className="flex flex-wrap gap-2">
              <input type="datetime-local" className={`${input} max-w-xs`} aria-label="Send time" value={when} onChange={(e) => setWhen(e.target.value)} />
              <button className={btn} disabled={busy || !when} onClick={() => setSchedule(when)}>Schedule</button>
              {issue.status === "scheduled" && <button className={btn} disabled={busy} onClick={() => setSchedule(null)}>Cancel schedule</button>}
            </div>
            <button disabled={busy} onClick={() => send("send")} className="rounded-lg bg-stone-950 px-5 py-2.5 font-semibold text-white disabled:opacity-50">
              Send to subscribers now
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 className="mb-4 text-2xl font-bold">{issue.subject}</h1>
          {stats && (
            <dl className="mb-4 grid grid-cols-4 gap-3">
              {(["total", "sent", "pending", "failed", "delivered", "opened", "clicked", "bounced"] as const).map((k) => (
                <div key={k} className="rounded-lg border border-stone-200 p-3">
                  <dt className="text-xs uppercase text-stone-500">{k}</dt>
                  <dd className="text-2xl font-bold">{stats[k]}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mb-4 text-xs text-stone-500">Delivered, opened and clicked need the Resend webhook. Open counts are approximate.</p>
          <div className="flex gap-2">
            <button className={btn} disabled={busy} onClick={load}>Refresh</button>
            {issue.status === "sending" && <button className={btn} disabled={busy} onClick={() => send("continue")}>Continue sending</button>}
            {Number(stats?.failed) > 0 && <button className={btn} disabled={busy} onClick={() => send("retry")}>Retry failed</button>}
          </div>
        </>
      )}
      {notice && <p role="status" className="mt-4 rounded-lg bg-stone-100 p-3 text-sm text-stone-900">{notice}</p>}

      {preview && (
        <Modal title="Preview" onClose={() => setPreview(null)}>
          <div className="mb-3 flex gap-2">
            {(["web", "email"] as const).map((p) => (
              <button key={p} className={`${btn} ${preview === p ? "bg-stone-200" : ""}`} onClick={() => setPreview(p)}>{p === "web" ? "Website" : "Email"}</button>
            ))}
            <button className={`${btn} ml-auto ${phone ? "bg-stone-200" : ""}`} aria-pressed={phone} onClick={() => setPhone(!phone)}>Phone width</button>
          </div>
          <div className="mx-auto" style={{ maxWidth: phone ? 375 : "100%" }}>
            {preview === "email" ? (
              <iframe title="Email preview" sandbox="" className="h-[60vh] w-full border border-stone-200" srcDoc={issueEmailHtml(issue, "#")} />
            ) : (
              <div className="border border-stone-200 p-4">
                <h1 className="mb-4 text-3xl font-bold">{issue.subject}</h1>
                <ArticleBody doc={issue.content} />
              </div>
            )}
          </div>
        </Modal>
      )}
      {versions && (
        <Modal title="Version history" onClose={() => setVersions(null)}>
          {versions.length === 0 ? <p>No saved versions yet.</p> : (
            <ul className="divide-y">
              {versions.map((v) => (
                <li key={v.id} className="flex justify-between py-2 text-sm">
                  <span>{new Date(v.created_at).toLocaleString()} · {v.subject || "(no subject)"}</span>
                  <button className="font-semibold text-amber-700" onClick={() => restore(v)}>Restore</button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
