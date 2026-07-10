export const REPORT_TABLES = [
  "pages",
  "navigation_edges",
  "ui_components",
  "forms",
  "buttons",
  "api_requests",
  "detected_roles",
  "business_modules",
] as const;

export type ReportTable = (typeof REPORT_TABLES)[number];

const IMMUTABLE_COLUMNS = new Set(["id", "crawl_job_id", "created_at"]);

export function isReportTable(value: string): value is ReportTable {
  return (REPORT_TABLES as readonly string[]).includes(value);
}

export function stripImmutableColumns(body: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!IMMUTABLE_COLUMNS.has(key)) result[key] = value;
  }
  return result;
}
