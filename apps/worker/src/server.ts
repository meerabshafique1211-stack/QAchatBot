import express from "express";
import { StartCrawlPayloadSchema, SubmitMfaPayloadSchema } from "@qa-bot/shared";
import { config } from "./config.js";
import { startCrawlJob, isWorkerBusy, getActiveJobId } from "./explorer/crawler.js";
import { submitMfaCode, isJobKnown } from "./jobs/jobManager.js";

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, busy: isWorkerBusy(), activeJobId: getActiveJobId() });
});

app.post("/jobs", (req, res) => {
  const parsed = StartCrawlPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  if (isWorkerBusy()) {
    res.status(409).json({ error: `Worker is busy with job ${getActiveJobId()}` });
    return;
  }

  startCrawlJob(parsed.data).catch((err) => {
    console.error("Failed to start crawl job:", err);
  });

  res.status(202).json({ ok: true, jobId: parsed.data.jobId });
});

app.post("/jobs/:id/mfa", (req, res) => {
  const parsed = SubmitMfaPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
    return;
  }

  const jobId = req.params.id;
  if (!isJobKnown(jobId)) {
    res.status(404).json({ error: `Unknown job ${jobId}` });
    return;
  }

  const delivered = submitMfaCode(jobId, parsed.data.code);
  if (!delivered) {
    res.status(409).json({ error: `Job ${jobId} is not currently awaiting an MFA code` });
    return;
  }

  res.json({ ok: true });
});

app.listen(config.port, () => {
  console.log(`[worker] listening on http://localhost:${config.port}`);
});
