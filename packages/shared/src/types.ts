export type CrawlJobStatus =
  | "pending"
  | "running"
  | "awaiting_mfa"
  | "completed"
  | "failed";

export type AuthMode = "guest" | "login";

export type ComponentType =
  | "modal"
  | "accordion"
  | "tab"
  | "dropdown"
  | "card"
  | "pagination"
  | "breadcrumb"
  | "filter"
  | "menu";

export type TriggerType = "link" | "button" | "menu" | "tab" | "redirect";

export interface CrawlProgress {
  pagesCrawled: number;
  pagesQueued: number;
  currentUrl?: string;
}

export interface Site {
  id: string;
  base_url: string;
  name: string | null;
  created_at: string;
}

export interface CrawlJob {
  id: string;
  site_id: string;
  status: CrawlJobStatus;
  auth_mode: AuthMode;
  max_pages: number;
  same_origin_only: boolean;
  mfa_required: boolean;
  progress: CrawlProgress;
  current_url: string | null;
  started_at: string | null;
  finished_at: string | null;
  error: string | null;
  created_at: string;
}

export interface PageRow {
  id: string;
  crawl_job_id: string;
  url: string;
  title: string | null;
  page_type: string | null;
  screenshot_url: string | null;
  is_protected: boolean;
  status_code: number | null;
  load_time_ms: number | null;
  console_errors: ConsoleErrorEntry[];
  discovered_via: string | null;
  created_at: string;
}

export interface ConsoleErrorEntry {
  type: string;
  text: string;
  timestamp: string;
}

export interface NavigationEdge {
  id: string;
  crawl_job_id: string;
  from_page_id: string | null;
  to_page_id: string | null;
  trigger_type: TriggerType;
  label: string | null;
}

export interface UiComponentRow {
  id: string;
  crawl_job_id: string;
  page_id: string;
  component_type: ComponentType;
  selector: string | null;
  label: string | null;
  metadata: Record<string, unknown>;
}

export interface FormField {
  name: string | null;
  label: string | null;
  type: string;
  required: boolean;
}

export interface FormRow {
  id: string;
  crawl_job_id: string;
  page_id: string;
  selector: string | null;
  purpose_guess: string | null;
  fields: FormField[];
  submit_label: string | null;
  is_destructive: boolean;
}

export interface ButtonRow {
  id: string;
  crawl_job_id: string;
  page_id: string;
  label: string | null;
  selector: string | null;
  is_destructive: boolean;
}

export interface ApiRequestRow {
  id: string;
  crawl_job_id: string;
  page_id: string | null;
  method: string;
  url: string;
  resource_type: string | null;
  status_code: number | null;
  timestamp: string;
}

export interface DetectedRole {
  id: string;
  crawl_job_id: string;
  role_name: string;
  evidence: Record<string, unknown>;
}

export interface BusinessModule {
  id: string;
  crawl_job_id: string;
  module_name: string;
  related_pages: string[];
  confidence: number;
}
