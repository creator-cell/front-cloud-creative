"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { buildAuthorizeUrl } from "@/lib/auth/oidc";
import { createPkcePair, createState } from "@/lib/auth/pkce";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";
const DASHBOARD_PATH = "/dashboard";
const CLIENT_ID = "creative";
const PARENT_AUTHORIZE_URL =
  process.env.NEXT_PUBLIC_PARENT_AUTHORIZE_URL ?? "http://localhost:4007/oauth/authorize";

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
  const [codeVerifier, setCodeVerifier] = useState<string | null>(null);

  const readCookie = (name: string) => {
    if (typeof document === "undefined") return null;
    const match = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`));
    if (!match) return null;
    return match.slice(name.length + 1);
  };

  useEffect(() => {
    if (!state || typeof window === "undefined") {
      setCodeVerifier(null);
      return;
    }
    const key = `pkce_verifier:${state}`;
    const storedSession = sessionStorage.getItem(key);
    const storedLocal = localStorage.getItem(key);
    let stored = storedSession ?? storedLocal;
    if (!stored) {
      const lastState =
        sessionStorage.getItem("pkce_last_state") ?? localStorage.getItem("pkce_last_state");
      if (lastState) {
        const fallbackKey = `pkce_verifier:${lastState}`;
        stored =
          sessionStorage.getItem(fallbackKey) ?? localStorage.getItem(fallbackKey);
        if (!stored) {
          stored = readCookie(`pkce_verifier_${lastState}`);
        }
      }
    }
    if (!stored) {
      stored = readCookie(`pkce_verifier_${state}`);
    }
    if (!stored) {
      stored = readCookie("pkce_verifier");
    }
    if (!stored) {
      const candidates = new Set<string>();
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const storageKey = sessionStorage.key(i);
        if (storageKey?.startsWith("pkce_verifier:")) {
          const value = sessionStorage.getItem(storageKey);
          if (value) candidates.add(value);
        }
      }
      for (let i = 0; i < localStorage.length; i += 1) {
        const storageKey = localStorage.key(i);
        if (storageKey?.startsWith("pkce_verifier:")) {
          const value = localStorage.getItem(storageKey);
          if (value) candidates.add(value);
        }
      }
      if (candidates.size === 1) {
        stored = Array.from(candidates)[0] ?? null;
      }
    }
    if (stored) {
      setCodeVerifier(stored);
      // NOTE: Do NOT delete verifier from storage here.
      // React StrictMode runs effects twice; deleting on the first run
      // causes the second run to find nothing, leaving codeVerifier as null.
      // Cleanup happens after the token exchange succeeds instead.
    } else {
      setCodeVerifier(null);
    }
  }, [state]);

  useEffect(() => {
    if (!code) {
      setErrorMessage("Missing authorization code.");
      setStatus("error");
      return;
    }
    if (!codeVerifier) {
      setErrorMessage("Missing PKCE verifier. Please sign in again.");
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
            code_verifier: codeVerifier,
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

        // Clean up PKCE storage after successful exchange
        const verifierKey = `pkce_verifier:${state}`;
        sessionStorage.removeItem(verifierKey);
        localStorage.removeItem(verifierKey);
        sessionStorage.removeItem(`pkce_ts:${state}`);
        localStorage.removeItem(`pkce_ts:${state}`);
        sessionStorage.removeItem("pkce_last_state");
        localStorage.removeItem("pkce_last_state");
        document.cookie = "pkce_last_state=; Max-Age=0; path=/";
        document.cookie = `pkce_verifier_${state}=; Max-Age=0; path=/`;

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
  }, [code, state, codeVerifier]);

  const restartSignIn = async () => {
    const redirectUri = `${window.location.origin}/auth/callback`;
    const newState = createState();
    const { verifier, challenge } = await createPkcePair();
    const verifierKey = `pkce_verifier:${newState}`;
    const tsKey = `pkce_ts:${newState}`;
    sessionStorage.setItem(verifierKey, verifier);
    sessionStorage.setItem(tsKey, String(Date.now()));
    localStorage.setItem(verifierKey, verifier);
    localStorage.setItem(tsKey, String(Date.now()));
    const destination = buildAuthorizeUrl({
      authorizeBaseUrl: PARENT_AUTHORIZE_URL,
      clientId: CLIENT_ID,
      redirectUri,
      state: newState,
      codeChallenge: challenge
    });
    window.location.assign(destination);
  };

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
            <button
              type="button"
              onClick={restartSignIn}
              className="inline-flex items-center justify-center rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
            >
              Restart Sign In
            </button>
          </>
        ) : (
          <p className="text-sm text-slate-300">Preparing your workspace…</p>
        )}
      </div>
    </div>
  );
}
