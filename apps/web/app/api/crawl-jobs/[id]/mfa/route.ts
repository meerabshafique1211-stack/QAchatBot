import { NextResponse } from "next/server";
import { z } from "zod";
import { submitWorkerMfa } from "@/lib/worker";

const MfaRequestSchema = z.object({ code: z.string().min(1).max(32) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const json = await request.json().catch(() => null);
  const parsed = MfaRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    await submitWorkerMfa(id, parsed.data);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
