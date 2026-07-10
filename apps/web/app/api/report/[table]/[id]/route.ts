import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";
import { isReportTable, stripImmutableColumns } from "@/lib/reportTables";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ table: string; id: string }> }
) {
  const { table, id } = await params;
  if (!isReportTable(table)) {
    return NextResponse.json({ error: `Unknown report table: ${table}` }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const updates = stripImmutableColumns(body as Record<string, unknown>);
  const supabase = supabaseServer();
  const { data, error } = await supabase
    .from(table)
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ row: data });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ table: string; id: string }> }
) {
  const { table, id } = await params;
  if (!isReportTable(table)) {
    return NextResponse.json({ error: `Unknown report table: ${table}` }, { status: 404 });
  }

  const supabase = supabaseServer();
  const { error } = await supabase.from(table).delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
