import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabaseServer";
import { startWorkerCrawl } from "@/lib/worker";

const NewCrawlRequestSchema = z.object({
  url: z.string().url(),
  authMode: z.enum(["guest", "login"]),
  email: z.string().optional(),
  password: z.string().optional(),
  mfaEnabled: z.boolean().default(false),
  maxPages: z.number().int().min(1).max(2000).default(200),
  sameOriginOnly: z.boolean().default(true),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = NewCrawlRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const input = parsed.data;

  if (input.authMode === "login" && (!input.email || !input.password)) {
    return NextResponse.json(
      { error: "Email and password are required for login mode" },
      { status: 400 }
    );
  }

  const supabase = supabaseServer();
  const baseUrl = new URL(input.url).origin;

  let siteId: string;
  const { data: existingSite } = await supabase
    .from("sites")
    .select("id")
    .eq("base_url", baseUrl)
    .maybeSingle();

  if (existingSite) {
    siteId = existingSite.id;
  } else {
    const { data: newSite, error: siteError } = await supabase
      .from("sites")
      .insert({ base_url: baseUrl })
      .select("id")
      .single();
    if (siteError || !newSite) {
      return NextResponse.json(
        { error: `Failed to create site: ${siteError?.message}` },
        { status: 500 }
      );
    }
    siteId = newSite.id;
  }

  const { data: job, error: jobError } = await supabase
    .from("crawl_jobs")
    .insert({
      site_id: siteId,
      status: "pending",
      auth_mode: input.authMode,
      max_pages: input.maxPages,
      same_origin_only: input.sameOriginOnly,
      mfa_required: false,
    })
    .select("id")
    .single();

  if (jobError || !job) {
    return NextResponse.json(
      { error: `Failed to create crawl job: ${jobError?.message}` },
      { status: 500 }
    );
  }

  try {
    await startWorkerCrawl({
      jobId: job.id,
      url: input.url,
      authMode: input.authMode,
      maxPages: input.maxPages,
      sameOriginOnly: input.sameOriginOnly,
      ...(input.authMode === "login"
        ? {
            credentials: {
              email: input.email!,
              password: input.password!,
              mfaEnabled: input.mfaEnabled,
            },
          }
        : {}),
    });
  } catch (err) {
    await supabase
      .from("crawl_jobs")
      .update({ status: "failed", error: String((err as Error).message) })
      .eq("id", job.id);
    return NextResponse.json(
      { error: `Failed to start worker: ${(err as Error).message}` },
      { status: 502 }
    );
  }

  return NextResponse.json({ jobId: job.id }, { status: 202 });
}
