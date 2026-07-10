import type { Page } from "playwright";
import { supabaseAdmin } from "../supabaseAdmin.js";

export async function captureAndUploadScreenshot(
  page: Page,
  jobId: string,
  pageIndex: number
): Promise<string | null> {
  try {
    const buffer = await page.screenshot({ fullPage: true, type: "jpeg", quality: 70 });
    const path = `${jobId}/${String(pageIndex).padStart(4, "0")}.jpg`;
    const { error } = await supabaseAdmin.storage
      .from("screenshots")
      .upload(path, buffer, { contentType: "image/jpeg", upsert: true });
    if (error) {
      console.error(`[screenshot] upload failed for ${path}:`, error.message);
      return null;
    }
    const { data } = supabaseAdmin.storage.from("screenshots").getPublicUrl(path);
    return data.publicUrl;
  } catch (err) {
    console.error("[screenshot] capture failed:", err);
    return null;
  }
}
