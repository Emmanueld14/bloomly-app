"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminErrorState, AdminLoadingState } from "@/components/ui/States";
import { createClient } from "@/lib/supabase/client";
import type { StorySubmission } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

export function StoriesPageClient() {
  const [rows, setRows] = useState<StorySubmission[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("story_submissions")
      .select("id, title, body, is_anonymous, author_name, email, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (fetchError) {
      setError(fetchError.message);
      setRows([]);
      return;
    }
    setRows((data || []) as StorySubmission[]);
    setError(null);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  async function setStatus(row: StorySubmission, status: "approved" | "declined" | "pending") {
    if (status === "declined" && !confirm("Decline this story? It will stay in the queue and will not be published.")) {
      return;
    }
    setPendingId(row.id);
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("story_submissions")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", row.id);
    setPendingId(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await load();
  }

  if (!rows && !error) return <AdminLoadingState />;
  if (error && !rows) return <AdminErrorState message={error} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Story submissions</h1>
        <p className="mt-1 text-sm text-gray-500">
          These are private. Approving a story records the decision — it does not publish a blog post by itself.
        </p>
      </div>
      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : null}
      <div className="space-y-4">
        {(rows || []).length === 0 ? (
          <p className="rounded-lg border border-[var(--admin-border)] bg-white px-4 py-10 text-center text-sm text-gray-500">
            No stories yet.
          </p>
        ) : (
          (rows || []).map((row) => {
            const busy = pendingId === row.id;
            return (
              <article key={row.id} className="rounded-lg border border-[var(--admin-border)] bg-white p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">{row.title}</h2>
                  <span className="text-xs uppercase tracking-wide text-gray-500">{row.status}</span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {row.is_anonymous ? "Anonymous" : row.author_name || "Named"} · {formatDateTime(row.created_at)}
                  {row.email ? ` · ${row.email}` : ""}
                </p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{row.body}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="admin-btn admin-btn-primary !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => void setStatus(row, "approved")}>
                    Approve
                  </button>
                  <button type="button" className="admin-btn admin-btn-secondary !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => void setStatus(row, "pending")}>
                    Mark pending
                  </button>
                  <button type="button" className="admin-btn admin-btn-danger !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => void setStatus(row, "declined")}>
                    Decline
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
