import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { isReportTable, stripImmutableColumns } from "@/lib/reportTables";

export async function POST(request: Request, { params }: { params: Promise<{ table: string }> }) {
  const { table } = await params;
  if (!isReportTable(table)) {
    return NextResponse.json({ error: `Unknown report table: ${table}` }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !body.crawlJobId) {
    return NextResponse.json({ error: "crawlJobId is required" }, { status: 400 });
  }

  const { crawlJobId, ...rest } = body as { crawlJobId: string; [key: string]: unknown };
  const row = { ...stripImmutableColumns(rest), crawl_job_id: crawlJobId };

  const supabase = supabaseServer();
  const { data, error } = await supabase.from(table).insert(row).select().single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ row: data }, { status: 201 });
}
