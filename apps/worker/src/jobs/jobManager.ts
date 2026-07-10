interface JobHandle {
  mfaResolver?: (code: string) => void;
}

const jobs = new Map<string, JobHandle>();

export function registerJob(jobId: string): void {
  jobs.set(jobId, {});
}

export function isJobKnown(jobId: string): boolean {
  return jobs.has(jobId);
}

export function unregisterJob(jobId: string): void {
  jobs.delete(jobId);
}

/**
 * Suspends the caller until POST /jobs/:id/mfa delivers a code for this job.
 */
export function waitForMfaCode(jobId: string): Promise<string> {
  return new Promise((resolve) => {
    const handle = jobs.get(jobId) ?? {};
    handle.mfaResolver = resolve;
    jobs.set(jobId, handle);
  });
}

export function submitMfaCode(jobId: string, code: string): boolean {
  const handle = jobs.get(jobId);
  if (!handle?.mfaResolver) return false;
  handle.mfaResolver(code);
  handle.mfaResolver = undefined;
  return true;
}
