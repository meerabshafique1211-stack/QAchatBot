import { notFound } from "next/navigation";
import { detectIntegration } from "@qa-bot/shared";
import { supabaseServer } from "@/lib/supabaseServer";
import { EditableSection } from "./EditableSection";
import { ExportJsonButton } from "./ExportJsonButton";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = supabaseServer();

  const { data: job } = await supabase.from("crawl_jobs").select("*, sites(*)").eq("id", id).single();
  if (!job) notFound();

  const [
    { data: pages },
    { data: edges },
    { data: components },
    { data: forms },
    { data: buttons },
    { data: apiRequests },
    { data: roles },
    { data: modules },
  ] = await Promise.all([
    supabase.from("pages").select("*").eq("crawl_job_id", id).order("created_at"),
    supabase.from("navigation_edges").select("*").eq("crawl_job_id", id),
    supabase.from("ui_components").select("*").eq("crawl_job_id", id),
    supabase.from("forms").select("*").eq("crawl_job_id", id),
    supabase.from("buttons").select("*").eq("crawl_job_id", id),
    supabase.from("api_requests").select("*").eq("crawl_job_id", id),
    supabase.from("detected_roles").select("*").eq("crawl_job_id", id),
    supabase.from("business_modules").select("*").eq("crawl_job_id", id),
  ]);

  const pageUrlById = new Map((pages ?? []).map((p) => [p.id, p.url]));

  const enrichedEdges = (edges ?? []).map((e) => ({
    ...e,
    from_url: e.from_page_id ? pageUrlById.get(e.from_page_id) ?? null : null,
    to_url: e.to_page_id ? pageUrlById.get(e.to_page_id) ?? null : null,
  }));

  const enrichedComponents = (components ?? []).map((c) => ({
    ...c,
    page_url: pageUrlById.get(c.page_id) ?? null,
  }));

  const enrichedForms = (forms ?? []).map((f) => ({
    ...f,
    page_url: pageUrlById.get(f.page_id) ?? null,
  }));

  const enrichedButtons = (buttons ?? []).map((b) => ({
    ...b,
    page_url: pageUrlById.get(b.page_id) ?? null,
  }));

  const seenApiKeys = new Set<string>();
  const dedupedApiRequests = (apiRequests ?? [])
    .filter((r) => {
      const key = `${r.method} ${r.url}`;
      if (seenApiKeys.has(key)) return false;
      seenApiKeys.add(key);
      return true;
    })
    .map((r) => ({ ...r, page_url: pageUrlById.get(r.page_id ?? "") ?? null, integration: detectIntegration(r.url) }))
    .sort((a, b) => (b.integration ? 1 : 0) - (a.integration ? 1 : 0))
    .slice(0, 200);

  const publicPages = (pages ?? []).filter((p) => !p.is_protected);
  const protectedPages = (pages ?? []).filter((p) => p.is_protected);
  const authPages = (pages ?? []).filter((p) => p.page_type === "auth");

  const fullReportJson = {
    site: job.sites,
    job,
    pages,
    navigationEdges: edges,
    uiComponents: components,
    forms,
    buttons,
    apiRequests,
    detectedRoles: roles,
    businessModules: modules,
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
            Application Understanding Report
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {job.sites?.base_url} · {pages?.length ?? 0} pages · auth mode: {job.auth_mode}
          </p>
        </div>
        <ExportJsonButton data={fullReportJson} filename={`application-report-${id}.json`} />
      </div>

      <p className="mt-6 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
        Review and edit every section below. Nothing here has been used to generate test cases yet —
        this report is only Agent 1&apos;s understanding of the application, for you to correct and confirm.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <Stat label="Public pages" value={publicPages.length} />
        <Stat label="Protected pages" value={protectedPages.length} />
        <Stat label="Auth pages" value={authPages.length} />
        <Stat label="Business modules" value={modules?.length ?? 0} />
      </div>

      <EditableSection
        title="Page Inventory"
        description="Every page discovered, its guessed type, and whether it required authentication."
        table="pages"
        crawlJobId={id}
        initialRows={pages ?? []}
        allowAdd={false}
        columns={[
          { key: "url", label: "URL", type: "readonly", width: "w-64" },
          { key: "title", label: "Title", type: "text" },
          { key: "page_type", label: "Page type", type: "text" },
          { key: "is_protected", label: "Protected", type: "boolean" },
          { key: "status_code", label: "Status", type: "readonly" },
        ]}
      />

      <EditableSection
        title="Navigation Map"
        description="Edges discovered between pages via links, menus, and tabs."
        table="navigation_edges"
        crawlJobId={id}
        initialRows={enrichedEdges}
        allowAdd={false}
        columns={[
          { key: "from_url", label: "From", type: "readonly", width: "w-56" },
          { key: "to_url", label: "To", type: "readonly", width: "w-56" },
          { key: "trigger_type", label: "Trigger", type: "text" },
          { key: "label", label: "Label", type: "text" },
        ]}
      />

      <EditableSection
        title="UI Components"
        description="Modals, tabs, accordions, dropdowns, menus, cards, pagination, breadcrumbs, and filters."
        table="ui_components"
        crawlJobId={id}
        initialRows={enrichedComponents}
        allowAdd={false}
        columns={[
          { key: "page_url", label: "Page", type: "readonly", width: "w-56" },
          { key: "component_type", label: "Type", type: "text" },
          { key: "label", label: "Label", type: "text" },
          { key: "selector", label: "Selector", type: "readonly" },
        ]}
      />

      <EditableSection
        title="Forms"
        description="Forms found on each page. Destructive forms (delete, payment, etc.) were never submitted."
        table="forms"
        crawlJobId={id}
        initialRows={enrichedForms}
        allowAdd={false}
        columns={[
          { key: "page_url", label: "Page", type: "readonly", width: "w-56" },
          { key: "purpose_guess", label: "Purpose", type: "text" },
          { key: "submit_label", label: "Submit label", type: "text" },
          { key: "is_destructive", label: "Destructive", type: "boolean" },
          { key: "fields", label: "Fields", type: "json" },
        ]}
      />

      <EditableSection
        title="Buttons"
        description="Interactive buttons found on each page."
        table="buttons"
        crawlJobId={id}
        initialRows={enrichedButtons}
        allowAdd={false}
        columns={[
          { key: "page_url", label: "Page", type: "readonly", width: "w-56" },
          { key: "label", label: "Label", type: "text" },
          { key: "is_destructive", label: "Destructive", type: "boolean" },
          { key: "selector", label: "Selector", type: "readonly" },
        ]}
      />

      <EditableSection
        title="Detected APIs & Integrations"
        description="Unique XHR/fetch requests observed, with known third-party integrations flagged."
        table="api_requests"
        crawlJobId={id}
        initialRows={dedupedApiRequests}
        allowAdd={false}
        columns={[
          { key: "page_url", label: "Page", type: "readonly", width: "w-56" },
          { key: "method", label: "Method", type: "readonly" },
          { key: "url", label: "URL", type: "readonly", width: "w-96" },
          { key: "integration", label: "Integration", type: "readonly" },
        ]}
      />

      <EditableSection
        title="Detected User Roles"
        description="Roles inferred from navigation and page content. Confirm or correct these."
        table="detected_roles"
        crawlJobId={id}
        initialRows={roles ?? []}
        emptyRow={{ role_name: "New role", evidence: {} }}
        columns={[
          { key: "role_name", label: "Role", type: "text" },
          { key: "evidence", label: "Evidence", type: "json" },
        ]}
      />

      <EditableSection
        title="Potential Business Modules"
        description="Guessed from URL structure and page titles. Rename, merge, or remove as needed."
        table="business_modules"
        crawlJobId={id}
        initialRows={modules ?? []}
        emptyRow={{ module_name: "New module", related_pages: [], confidence: 0.5 }}
        columns={[
          { key: "module_name", label: "Module", type: "text" },
          { key: "related_pages", label: "Related pages", type: "json" },
          { key: "confidence", label: "Confidence", type: "text" },
        ]}
      />

      <section className="mt-10 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="text-lg font-semibold text-black dark:text-zinc-50">
          Unknown assumptions requiring confirmation
        </h2>
        <ul className="mt-2 list-inside list-disc text-sm text-zinc-600 dark:text-zinc-400">
          <li>Only the pages reachable from the crawl entry point within the page limit were explored.</li>
          <li>Only one authenticated role was explored (the credentials you supplied). Other roles are guesses based on visible nav items, not verified.</li>
          <li>Elements matching the destructive-action blocklist were recorded but never clicked or submitted.</li>
          <li>Page types, business modules, and role evidence are heuristic guesses — please correct them above.</li>
        </ul>
      </section>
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
