"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type AuthChoice = "guest" | "login";

export default function Home() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [authChoice, setAuthChoice] = useState<AuthChoice>("guest");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [maxPages, setMaxPages] = useState(200);
  const [sameOriginOnly, setSameOriginOnly] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/crawl-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          authMode: authChoice,
          email: authChoice === "login" ? email : undefined,
          password: authChoice === "login" ? password : undefined,
          mfaEnabled: authChoice === "login" ? mfaEnabled : false,
          maxPages,
          sameOriginOnly,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Failed to start exploration");
      }
      router.push(`/jobs/${body.jobId}`);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16 dark:bg-black">
      <main className="w-full max-w-xl rounded-2xl border border-black/10 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-zinc-950">
        <h1 className="text-2xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Website Explorer
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Enter a website to safely explore. Agent 1 maps the site&apos;s pages, navigation,
          forms, and components — it never submits destructive actions.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-6">
          <div>
            <label htmlFor="url" className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Website URL
            </label>
            <input
              id="url"
              type="url"
              required
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Authentication
            </legend>
            <div className="mt-2 flex gap-4">
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="radio"
                  name="authChoice"
                  checked={authChoice === "guest"}
                  onChange={() => setAuthChoice("guest")}
                />
                Continue as Guest
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="radio"
                  name="authChoice"
                  checked={authChoice === "login"}
                  onChange={() => setAuthChoice("login")}
                />
                Login Required
              </label>
            </div>
          </fieldset>

          {authChoice === "login" && (
            <div className="flex flex-col gap-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  required={authChoice === "login"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required={authChoice === "login"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={mfaEnabled}
                  onChange={(e) => setMfaEnabled(e.target.checked)}
                />
                This account may require an MFA code (you&apos;ll be prompted during exploration)
              </label>
            </div>
          )}

          <details className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
            <summary className="cursor-pointer font-medium text-zinc-800 dark:text-zinc-200">
              Crawl settings
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <div>
                <label htmlFor="maxPages" className="block text-sm text-zinc-700 dark:text-zinc-300">
                  Max pages
                </label>
                <input
                  id="maxPages"
                  type="number"
                  min={1}
                  max={2000}
                  value={maxPages}
                  onChange={(e) => setMaxPages(Number(e.target.value))}
                  className="mt-1.5 w-32 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <label className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={sameOriginOnly}
                  onChange={(e) => setSameOriginOnly(e.target.checked)}
                />
                Stay on the same origin only
              </label>
            </div>
          </details>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            {submitting ? "Starting exploration…" : "Start Exploration"}
          </button>
        </form>
      </main>
    </div>
  );
}
