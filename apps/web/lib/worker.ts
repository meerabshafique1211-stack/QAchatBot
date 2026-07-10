import type { StartCrawlPayload, SubmitMfaPayload } from "@qa-bot/shared";

function workerUrl(): string {
  return process.env.WORKER_URL ?? "http://localhost:4000";
}

export async function startWorkerCrawl(payload: StartCrawlPayload): Promise<void> {
  const res = await fetch(`${workerUrl()}/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Worker rejected crawl start (${res.status}): ${body}`);
  }
}

export async function submitWorkerMfa(jobId: string, payload: SubmitMfaPayload): Promise<void> {
  const res = await fetch(`${workerUrl()}/jobs/${jobId}/mfa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Worker rejected MFA code (${res.status}): ${body}`);
  }
}
