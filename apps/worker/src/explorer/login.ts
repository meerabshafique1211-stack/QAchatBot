import type { Page } from "playwright";
import type { Credentials } from "./types.js";
import { supabaseAdmin } from "../supabaseAdmin.js";
import { waitForMfaCode } from "../jobs/jobManager.js";

const EMAIL_SELECTORS = [
  'input[type="email"]',
  'input[name*="email" i]',
  'input[id*="email" i]',
  'input[name*="user" i]',
  'input[autocomplete="username"]',
];

const PASSWORD_SELECTORS = ['input[type="password"]'];

const SUBMIT_SELECTORS = [
  'button[type="submit"]',
  'input[type="submit"]',
  'button:has-text("Log in")',
  'button:has-text("Sign in")',
  'button:has-text("Login")',
];

const MFA_HINT_SELECTORS = [
  'input[autocomplete="one-time-code"]',
  'input[name*="otp" i]',
  'input[name*="code" i]',
  'input[id*="otp" i]',
];

async function findFirst(page: Page, selectors: string[]) {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    if (await locator.count()) return locator;
  }
  return null;
}

async function looksLikeMfaPrompt(page: Page): Promise<boolean> {
  const mfaInput = await findFirst(page, MFA_HINT_SELECTORS);
  if (mfaInput) return true;
  const bodyText = (await page.textContent("body").catch(() => "")) ?? "";
  return /verification code|two-factor|2fa|one-time code|authenticator/i.test(bodyText);
}

export async function performLogin(
  page: Page,
  credentials: Credentials,
  jobId: string
): Promise<void> {
  // `page` has already been navigated to the entry URL by the crawler.
  const emailField = await findFirst(page, EMAIL_SELECTORS);
  const passwordField = await findFirst(page, PASSWORD_SELECTORS);

  if (!emailField || !passwordField) {
    throw new Error("Could not locate a login form (email/password fields not found)");
  }

  await emailField.fill(credentials.email);
  await passwordField.fill(credentials.password);

  const submit = await findFirst(page, SUBMIT_SELECTORS);
  if (submit) {
    await Promise.all([
      page.waitForLoadState("domcontentloaded").catch(() => undefined),
      submit.click(),
    ]);
  } else {
    await passwordField.press("Enter");
    await page.waitForLoadState("domcontentloaded").catch(() => undefined);
  }

  await page.waitForTimeout(1000);

  if (credentials.mfaEnabled && (await looksLikeMfaPrompt(page))) {
    await supabaseAdmin
      .from("crawl_jobs")
      .update({ status: "awaiting_mfa", mfa_required: true })
      .eq("id", jobId);

    const code = await waitForMfaCode(jobId);

    await supabaseAdmin.from("crawl_jobs").update({ status: "running" }).eq("id", jobId);

    const mfaField = await findFirst(page, MFA_HINT_SELECTORS);
    if (!mfaField) {
      throw new Error("MFA code submitted but no MFA input field could be found on the page");
    }
    await mfaField.fill(code);

    const mfaSubmit = await findFirst(page, SUBMIT_SELECTORS);
    if (mfaSubmit) {
      await Promise.all([
        page.waitForLoadState("domcontentloaded").catch(() => undefined),
        mfaSubmit.click(),
      ]);
    } else {
      await mfaField.press("Enter");
      await page.waitForLoadState("domcontentloaded").catch(() => undefined);
    }
  }
}
