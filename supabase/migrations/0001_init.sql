-- Agent 1: Website Explorer schema

create extension if not exists "pgcrypto";

create table if not exists sites (
  id uuid primary key default gen_random_uuid(),
  base_url text not null,
  name text,
  created_at timestamptz not null default now()
);

create table if not exists crawl_jobs (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'awaiting_mfa', 'completed', 'failed')),
  auth_mode text not null check (auth_mode in ('guest', 'login')),
  max_pages integer not null default 200,
  same_origin_only boolean not null default true,
  mfa_required boolean not null default false,
  progress jsonb not null default '{"pagesCrawled":0,"pagesQueued":0}'::jsonb,
  current_url text,
  started_at timestamptz,
  finished_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);

create table if not exists pages (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  url text not null,
  title text,
  page_type text,
  screenshot_url text,
  is_protected boolean not null default false,
  status_code integer,
  load_time_ms integer,
  console_errors jsonb not null default '[]'::jsonb,
  discovered_via text,
  created_at timestamptz not null default now()
);

create table if not exists navigation_edges (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  from_page_id uuid references pages (id) on delete cascade,
  to_page_id uuid references pages (id) on delete cascade,
  trigger_type text not null check (trigger_type in ('link', 'button', 'menu', 'tab', 'redirect')),
  label text
);

create table if not exists ui_components (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  page_id uuid not null references pages (id) on delete cascade,
  component_type text not null
    check (component_type in ('modal', 'accordion', 'tab', 'dropdown', 'card', 'pagination', 'breadcrumb', 'filter', 'menu')),
  selector text,
  label text,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists forms (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  page_id uuid not null references pages (id) on delete cascade,
  selector text,
  purpose_guess text,
  fields jsonb not null default '[]'::jsonb,
  submit_label text,
  is_destructive boolean not null default false
);

create table if not exists buttons (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  page_id uuid not null references pages (id) on delete cascade,
  label text,
  selector text,
  is_destructive boolean not null default false
);

create table if not exists api_requests (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  page_id uuid references pages (id) on delete cascade,
  method text not null,
  url text not null,
  resource_type text,
  status_code integer,
  "timestamp" timestamptz not null default now()
);

create table if not exists detected_roles (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  role_name text not null,
  evidence jsonb not null default '{}'::jsonb
);

create table if not exists business_modules (
  id uuid primary key default gen_random_uuid(),
  crawl_job_id uuid not null references crawl_jobs (id) on delete cascade,
  module_name text not null,
  related_pages jsonb not null default '[]'::jsonb,
  confidence numeric not null default 0.5
);

create index if not exists pages_crawl_job_id_idx on pages (crawl_job_id);
create index if not exists navigation_edges_crawl_job_id_idx on navigation_edges (crawl_job_id);
create index if not exists ui_components_crawl_job_id_idx on ui_components (crawl_job_id);
create index if not exists forms_crawl_job_id_idx on forms (crawl_job_id);
create index if not exists buttons_crawl_job_id_idx on buttons (crawl_job_id);
create index if not exists api_requests_crawl_job_id_idx on api_requests (crawl_job_id);
create index if not exists detected_roles_crawl_job_id_idx on detected_roles (crawl_job_id);
create index if not exists business_modules_crawl_job_id_idx on business_modules (crawl_job_id);

-- Realtime: broadcast row-level changes for live progress in the UI
alter publication supabase_realtime add table crawl_jobs;
alter publication supabase_realtime add table pages;
alter publication supabase_realtime add table forms;
alter publication supabase_realtime add table ui_components;

-- Storage bucket for page screenshots
insert into storage.buckets (id, name, public)
values ('screenshots', 'screenshots', true)
on conflict (id) do nothing;

drop policy if exists "Public read access to screenshots" on storage.objects;
create policy "Public read access to screenshots"
  on storage.objects for select
  using (bucket_id = 'screenshots');
