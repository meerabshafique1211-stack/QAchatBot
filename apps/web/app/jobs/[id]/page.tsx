import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";
import { JobDashboard } from "./JobDashboard";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = supabaseServer();

  const { data: job } = await supabase.from("crawl_jobs").select("*").eq("id", id).single();
  if (!job) notFound();

  const { data: pages } = await supabase
    .from("pages")
    .select("*")
    .eq("crawl_job_id", id)
    .order("created_at", { ascending: true });

  return <JobDashboard jobId={id} initialJob={job} initialPages={pages ?? []} />;
}
