"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CrawlJob, PageRow } from "@qa-bot/shared";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

const STATUS_LABEL: Record<CrawlJob["status"], string> = {
  pending: "Pending",
  running: "Exploring…",
  awaiting_mfa: "Waiting for MFA code",
  completed: "Completed",
  failed: "Failed",
};

export function JobDashboard({
  jobId,
  initialJob,
  initialPages,
}: {
  jobId: string;
  initialJob: CrawlJob;
  initialPages: PageRow[];
}) {
  const [job, setJob] = useState<CrawlJob>(initialJob);
  const [pages, setPages] = useState<PageRow[]>(initialPages);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaSubmitting, setMfaSubmitting] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = supabaseBrowser();
    const channel = supabase
      .channel(`job-${jobId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "crawl_jobs", filter: `id=eq.${jobId}` },
        (payload) => setJob(payload.new as CrawlJob)
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "pages", filter: `crawl_job_id=eq.${jobId}` },
        (payload) => setPages((prev) => [...prev, payload.new as PageRow])
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [jobId]);

  async function submitMfa(e: React.FormEvent) {
    e.preventDefault();
    setMfaSubmitting(true);
    setMfaError(null);
    try {
      const res = await fetch(`/api/crawl-jobs/${jobId}/mfa`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: mfaCode }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed to submit code");
      setMfaCode("");
    } catch (err) {
      setMfaError((err as Error).message);
    } finally {
      setMfaSubmitting(false);
    }
  }

  const totalConsoleErrors = pages.reduce((sum, p) => sum + (p.console_errors?.length ?? 0), 0);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-black dark:text-zinc-50">
            {STATUS_LABEL[job.status]}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {job.current_url ?? "Starting…"}
          </p>
        </div>
        {job.status === "completed" && (
          <Link
            href={`/jobs/${jobId}/report`}
            className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            View Report
          </Link>
        )}
      </div>

      {job.status === "failed" && job.error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {job.error}
        </p>
      )}

      {job.status === "awaiting_mfa" && (
        <form
          onSubmit={submitMfa}
          className="mt-6 flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950"
        >
          <label htmlFor="mfaCode" className="text-sm font-medium text-amber-900 dark:text-amber-200">
            The site is asking for a verification code. Enter it below to continue exploring.
          </label>
          <div className="flex gap-2">
            <input
              id="mfaCode"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              required
              className="flex-1 rounded-lg border border-amber-300 px-3 py-2 text-sm outline-none dark:border-amber-700 dark:bg-zinc-900"
            />
            <button
              type="submit"
              disabled={mfaSubmitting}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
            >
              Submit
            </button>
          </div>
          {mfaError && <p className="text-sm text-red-700 dark:text-red-300">{mfaError}</p>}
        </form>
      )}

      <div className="mt-6 grid grid-cols-3 gap-4 text-sm">
        <Stat label="Pages crawled" value={pages.length} />
        <Stat label="Max pages" value={job.max_pages} />
        <Stat label="Console errors" value={totalConsoleErrors} />
      </div>

      <h2 className="mt-8 text-sm font-medium text-zinc-800 dark:text-zinc-200">
        Discovered pages
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {pages.map((page) => (
          <li
            key={page.id}
            className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
          >
            {page.screenshot_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={page.screenshot_url} alt={page.title ?? page.url} className="h-32 w-full object-cover object-top" />
            ) : (
              <div className="flex h-32 w-full items-center justify-center bg-zinc-100 text-xs text-zinc-400 dark:bg-zinc-900">
                No screenshot
              </div>
            )}
            <div className="p-2">
              <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                {page.title || page.url}
              </p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-500">{page.url}</p>
            </div>
          </li>
        ))}
      </ul>
      {pages.length === 0 && (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
          No pages discovered yet…
        </p>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="text-lg font-semibold text-black dark:text-zinc-50">{value}</p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
    </div>
  );
}
