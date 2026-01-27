"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";
const DASHBOARD_PATH = "/dashboard";

type TokenResponse = {
  ok?: boolean;
  access_token?: string;
  refresh_token?: string;
  user?: Record<string, unknown>;
  entitlements?: Record<string, unknown>;
  wallet?: Record<string, unknown>;
  error?: string;
  message?: string;
};

export default function AuthCallbackPage() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const hasExchanged = useRef(false);

  const code = useMemo(() => searchParams?.get("code") ?? "", [searchParams]);
  const state = useMemo(() => searchParams?.get("state") ?? "", [searchParams]);

  useEffect(() => {
    if (!code) {
      setErrorMessage("Missing authorization code.");
      setStatus("error");
      return;
    }
    if (hasExchanged.current) {
      return;
    }
    hasExchanged.current = true;
    let redirectTimer: ReturnType<typeof setTimeout> | null = null;

    const exchangeToken = async () => {
      try {
        setStatus("loading");
        const response = await fetch(`${API_BASE}/auth/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            ...(state ? { state } : {}),
          }),
          credentials: "include",
          cache: "no-store",
        });

        const rawText = await response.text();
        let payload: TokenResponse = {};
        if (rawText) {
          try {
            payload = JSON.parse(rawText) as TokenResponse;
          } catch {
            payload = {};
          }
        }

        if (!response.ok || payload.ok === false) {
          const message =
            payload.error ??
            payload.message ??
            "Token exchange failed. Please try signing in again.";
          throw new Error(message);
        }

        setStatus("success");
        redirectTimer = setTimeout(() => {
          window.location.replace(DASHBOARD_PATH);
        }, 150);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "Token exchange failed.");
        setStatus("error");
      }
    };

    void exchangeToken();

    return () => {
      if (redirectTimer) {
        clearTimeout(redirectTimer);
      }
    };
  }, [code, state]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-10 text-slate-100">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
        <h1 className="text-xl font-semibold">Secure Authentication</h1>
        {status === "loading" ? (
          <p className="text-sm text-slate-300">Finalizing your sign-in…</p>
        ) : status === "success" ? (
          <>
            <p className="text-sm text-slate-300">Redirecting to your dashboard…</p>
            <Link
              href={DASHBOARD_PATH}
              className="inline-flex items-center justify-center rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
            >
              Continue to Dashboard
            </Link>
          </>
        ) : status === "error" ? (
          <>
            <p className="text-sm text-rose-300">{errorMessage}</p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
            >
              Back to Login
            </Link>
          </>
        ) : (
          <p className="text-sm text-slate-300">Preparing your workspace…</p>
        )}
      </div>
    </div>
  );
}
