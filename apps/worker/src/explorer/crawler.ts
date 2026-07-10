import { PlaywrightCrawler } from "crawlee";
import type { Page } from "playwright";
import { isDestructiveElement, type StartCrawlPayload } from "@qa-bot/shared";
import { supabaseAdmin } from "../supabaseAdmin.js";
import { config } from "../config.js";
import { registerJob, unregisterJob } from "../jobs/jobManager.js";
import { performLogin } from "./login.js";
import { extractPageSnapshot } from "./extract.js";
import { attachCapture, type PageCapture } from "./capture.js";
import { captureAndUploadScreenshot } from "./screenshot.js";
import { safelyExpandUi, classifyDestructive } from "./interact.js";
import { detectIntegration, guessPageType, guessBusinessModule } from "./heuristics.js";

let activeJobId: string | null = null;

export function isWorkerBusy(): boolean {
  return activeJobId !== null;
}

export function getActiveJobId(): string | null {
  return activeJobId;
}

export async function startCrawlJob(payload: StartCrawlPayload): Promise<void> {
  if (activeJobId) {
    throw new Error(
      `Worker is already running job ${activeJobId}. Only one crawl can run at a time.`
    );
  }
  activeJobId = payload.jobId;
  registerJob(payload.jobId);

  runCrawl(payload)
    .catch(async (err) => {
      console.error(`[crawl ${payload.jobId}] failed:`, err);
      await supabaseAdmin
        .from("crawl_jobs")
        .update({
          status: "failed",
          error: String((err as Error)?.message ?? err),
          finished_at: new Date().toISOString(),
        })
        .eq("id", payload.jobId);
    })
    .finally(() => {
      unregisterJob(payload.jobId);
      activeJobId = null;
    });
}

async function runCrawl(payload: StartCrawlPayload): Promise<void> {
  const { jobId, url, authMode, credentials, maxPages, sameOriginOnly } = payload;
  const origin = new URL(url).origin;

  await supabaseAdmin
    .from("crawl_jobs")
    .update({ status: "running", started_at: new Date().toISOString() })
    .eq("id", jobId);

  let pagesCrawled = 0;
  const pageIdByUrl = new Map<string, string>();
  const seenRoles = new Set<string>();
  const moduleMap = new Map<string, Set<string>>();
  const captureByPage = new WeakMap<Page, { capture: PageCapture; detach: () => void }>();
  const failedUrls: string[] = [];

  const crawler = new PlaywrightCrawler({
    launchContext: { launchOptions: { headless: config.headless } },
    maxRequestsPerCrawl: maxPages,
    requestHandlerTimeoutSecs: 90,
    navigationTimeoutSecs: 45,
    maxRequestRetries: 1,

    preNavigationHooks: [
      async ({ page }) => {
        if (!captureByPage.has(page)) {
          captureByPage.set(page, attachCapture(page));
        }
      },
    ],

    async requestHandler(ctx) {
      const { page, request, enqueueLinks, closeCookieModals, log, response } = ctx;
      const isEntry = request.userData?.isEntry === true;

      if (isEntry && authMode === "login" && credentials) {
        try {
          await performLogin(page, credentials, jobId);
        } catch (err) {
          log.warning(`Login attempt failed: ${(err as Error).message}`);
        }
      }

      await closeCookieModals().catch(() => undefined);
      await page.waitForTimeout(400);

      const currentUrl = page.url();
      if (pageIdByUrl.has(currentUrl)) return; // already recorded (e.g. redirected to a page we've seen)

      const title = await page.title().catch(() => "");
      const captureHandle = captureByPage.get(page);
      const capture = captureHandle?.capture ?? {
        consoleErrors: [],
        requests: [],
        failedRequests: [],
      };

      const snapshot = await extractPageSnapshot(page);
      await safelyExpandUi(page, snapshot.components);
      const expanded = await extractPageSnapshot(page);

      pagesCrawled += 1;
      const screenshotUrl = await captureAndUploadScreenshot(page, jobId, pagesCrawled);

      const { data: pageRow, error: pageError } = await supabaseAdmin
        .from("pages")
        .insert({
          crawl_job_id: jobId,
          url: currentUrl,
          title,
          page_type: guessPageType(currentUrl, title),
          screenshot_url: screenshotUrl,
          is_protected: authMode === "login",
          status_code: response?.status() ?? null,
          load_time_ms: null,
          console_errors: capture.consoleErrors,
          discovered_via: isEntry ? "entry" : (request.userData?.triggerType as string) ?? "link",
        })
        .select("id")
        .single();

      if (pageError || !pageRow) {
        log.warning(`Failed to persist page row for ${currentUrl}: ${pageError?.message}`);
        return;
      }
      pageIdByUrl.set(currentUrl, pageRow.id);

      const fromUrl = request.userData?.fromUrl as string | undefined;
      if (fromUrl && pageIdByUrl.has(fromUrl)) {
        await supabaseAdmin.from("navigation_edges").insert({
          crawl_job_id: jobId,
          from_page_id: pageIdByUrl.get(fromUrl),
          to_page_id: pageRow.id,
          trigger_type: (request.userData?.triggerType as string) ?? "link",
          label: (request.userData?.linkLabel as string) ?? null,
        });
      }

      if (expanded.components.length) {
        await supabaseAdmin.from("ui_components").insert(
          expanded.components.slice(0, 100).map((c) => ({
            crawl_job_id: jobId,
            page_id: pageRow.id,
            component_type: c.type,
            selector: c.selector,
            label: c.label,
            metadata: {},
          }))
        );
      }

      if (expanded.forms.length) {
        await supabaseAdmin.from("forms").insert(
          expanded.forms.slice(0, 30).map((f) => ({
            crawl_job_id: jobId,
            page_id: pageRow.id,
            selector: f.selector,
            purpose_guess: f.purposeGuess,
            fields: f.fields,
            submit_label: f.submitLabel,
            is_destructive: isDestructiveElement({ text: f.submitLabel ?? f.purposeGuess }),
          }))
        );
      }

      const classifiedButtons = classifyDestructive(expanded.buttons);
      if (classifiedButtons.length) {
        await supabaseAdmin.from("buttons").insert(
          classifiedButtons.slice(0, 200).map((b) => ({
            crawl_job_id: jobId,
            page_id: pageRow.id,
            label: b.text,
            selector: b.selector,
            is_destructive: b.isDestructive,
          }))
        );
      }

      const relevantRequests = capture.requests.filter(
        (r) => r.resourceType === "xhr" || r.resourceType === "fetch" || detectIntegration(r.url)
      );
      if (relevantRequests.length) {
        await supabaseAdmin.from("api_requests").insert(
          relevantRequests.slice(0, 150).map((r) => ({
            crawl_job_id: jobId,
            page_id: pageRow.id,
            method: r.method,
            url: r.url,
            resource_type: r.resourceType,
            status_code: r.statusCode,
            timestamp: r.timestamp,
          }))
        );
      }

      const adminNav = expanded.links.find((l) => /\badmin\b/i.test(l.text));
      if (adminNav && !seenRoles.has("admin")) {
        seenRoles.add("admin");
        await supabaseAdmin.from("detected_roles").insert({
          crawl_job_id: jobId,
          role_name: "admin (possible)",
          evidence: { page: currentUrl, linkText: adminNav.text },
        });
      }

      const moduleGuess = guessBusinessModule(currentUrl);
      if (moduleGuess) {
        if (!moduleMap.has(moduleGuess)) moduleMap.set(moduleGuess, new Set());
        moduleMap.get(moduleGuess)!.add(currentUrl);
      }

      const candidateLinks = classifyDestructive(expanded.links).filter(
        (l) => !l.isDestructive && l.href && (!sameOriginOnly || l.href.startsWith(origin))
      );

      if (candidateLinks.length) {
        await enqueueLinks({
          urls: candidateLinks.map((l) => l.href!),
          strategy: sameOriginOnly ? "same-origin" : "all",
          transformRequestFunction: (req) => {
            req.userData = { ...req.userData, fromUrl: currentUrl, triggerType: "link" };
            return req;
          },
        });
      }

      await supabaseAdmin
        .from("crawl_jobs")
        .update({
          progress: { pagesCrawled, pagesQueued: 0 },
          current_url: currentUrl,
        })
        .eq("id", jobId);
    },

    failedRequestHandler({ request, log }) {
      failedUrls.push(request.url);
      log.warning(`Request failed permanently: ${request.url}`);
    },
  });

  await crawler.run([{ url, userData: { isEntry: true } }]);

  if (pagesCrawled === 0) {
    throw new Error(
      failedUrls.length
        ? `No pages could be crawled. ${failedUrls.length} request(s) failed, e.g. ${failedUrls[0]}`
        : "No pages could be crawled (the crawler produced no results)."
    );
  }

  for (const [moduleName, urls] of moduleMap.entries()) {
    await supabaseAdmin.from("business_modules").insert({
      crawl_job_id: jobId,
      module_name: moduleName,
      related_pages: Array.from(urls).slice(0, 50),
      confidence: Math.min(0.9, 0.3 + urls.size * 0.1),
    });
  }

  await supabaseAdmin
    .from("crawl_jobs")
    .update({ status: "completed", finished_at: new Date().toISOString() })
    .eq("id", jobId);
}
