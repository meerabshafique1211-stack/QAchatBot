import { z } from "zod";

export const CredentialsSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
  mfaEnabled: z.boolean().default(false),
});

export const StartCrawlPayloadSchema = z.object({
  jobId: z.string().uuid(),
  url: z.string().url(),
  authMode: z.enum(["guest", "login"]),
  credentials: CredentialsSchema.optional(),
  maxPages: z.number().int().min(1).max(2000).default(200),
  sameOriginOnly: z.boolean().default(true),
});

export type StartCrawlPayload = z.infer<typeof StartCrawlPayloadSchema>;

export const SubmitMfaPayloadSchema = z.object({
  code: z.string().min(1).max(32),
});

export type SubmitMfaPayload = z.infer<typeof SubmitMfaPayloadSchema>;
