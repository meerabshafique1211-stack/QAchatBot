import type { Page } from "playwright";
import { isDestructiveElement } from "@qa-bot/shared";
import type { RawComponent } from "./extract.js";

const EXPANDABLE_TYPES = new Set(["tab", "accordion", "dropdown", "modal", "menu"]);
const MAX_PER_TYPE = 4;

/**
 * Safely opens tabs/accordions/dropdowns/modals/menus so more of the page's
 * content and links become visible before the final snapshot is taken.
 * Never interacts with anything the safety blocklist flags as destructive.
 */
export async function safelyExpandUi(page: Page, components: RawComponent[]): Promise<void> {
  const counts = new Map<string, number>();

  for (const component of components) {
    if (!EXPANDABLE_TYPES.has(component.type)) continue;
    if (isDestructiveElement({ text: component.label })) continue;

    const count = counts.get(component.type) ?? 0;
    if (count >= MAX_PER_TYPE) continue;
    counts.set(component.type, count + 1);

    try {
      const locator = page.locator(component.selector).first();
      if (!(await locator.count())) continue;
      if (!(await locator.isVisible().catch(() => false))) continue;
      await locator.click({ timeout: 2000, trial: false }).catch(() => undefined);
      await page.waitForTimeout(250);

      if (component.type === "modal") {
        await page.keyboard.press("Escape").catch(() => undefined);
        await page.waitForTimeout(150);
      }
    } catch {
      // Best-effort only; skip anything that fails to open safely.
    }
  }
}

/**
 * Filters raw buttons/forms down to those safe to record as interactive,
 * tagging destructive ones instead of ever clicking/submitting them.
 */
export function classifyDestructive<T extends { text?: string | null; ariaLabel?: string | null; name?: string | null; href?: string | null }>(
  items: T[]
): (T & { isDestructive: boolean })[] {
  return items.map((item) => ({
    ...item,
    isDestructive: isDestructiveElement({
      text: item.text,
      ariaLabel: item.ariaLabel,
      name: item.name,
      href: item.href,
    }),
  }));
}
