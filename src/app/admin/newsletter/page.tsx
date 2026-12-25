"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Issue } from "@/types/database";

export default function IssuesPage() {
  const router = useRouter();
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [subscribers, setSubscribers] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const db = createSupabaseBrowserClient();
    db.from("issues").select("*").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (error) setError(error.message);
      setIssues(data ?? []);
    });
    db.from("subscribers").select("id", { count: "exact", head: true }).eq("confirmed", true).is("unsubscribed_at", null)
      .then(({ count }) => setSubscribers(count));
  }, []);

  async function create() {
    const { data, error } = await createSupabaseBrowserClient()
      .from("issues").insert({ slug: `issue-${crypto.randomUUID().slice(0, 8)}` }).select("id").single();
    if (error) setError(error.message);
    else router.push(`/admin/newsletter/${data.id}`);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Newsletter issues</h1>
          {subscribers !== null && <p className="text-stone-500">{subscribers} active subscriber{subscribers === 1 ? "" : "s"}</p>}
        </div>
        <button onClick={create} className="rounded-lg bg-stone-950 px-5 py-2.5 font-medium text-white">+ New issue</button>
      </div>
      {error && <p role="alert" className="mb-4 text-red-600">{error}</p>}
      {issues === null ? <p>Loading…</p> : issues.length === 0 ? <p className="text-stone-500">No issues yet.</p> : (
        <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white text-stone-900">
          {issues.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-4 p-4">
              <Link href={`/admin/newsletter/${i.id}`} className="min-w-0 truncate font-semibold hover:underline">{i.subject || "(no subject)"}</Link>
              <span className="shrink-0 rounded-full bg-stone-100 px-3 py-1 text-xs font-bold uppercase">
                {i.status}{i.status === "scheduled" && i.scheduled_at ? ` · ${new Date(i.scheduled_at).toLocaleString()}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
