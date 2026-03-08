"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { planOptions } from "@/components/plan-selector";
import { buildAuthorizeUrl } from "@/lib/auth/oidc";
import { createPkcePair, createState } from "@/lib/auth/pkce";

type Mode = "signin" | "register" | "forgot";
type RegisterStep = 1 | 2;
const freePlanOption = [
  {
    id: "free" as const,
    label: "Free",
    price: "$0",
    description: "Try the studio with shared capacity and community prompts.",
    perks: ["Shared usage pool", "Community templates", "Email support"]
  }
] as const;

type RegisterPlan = (typeof freePlanOption)[number] | (typeof planOptions)[number];
type RegisterPlanId = RegisterPlan["id"];
const registerPlanOptions: RegisterPlan[] = [...freePlanOption, ...planOptions];
const DEFAULT_PLAN: RegisterPlanId = "free";
const ALLOWED_PARENT_PLAN_KEYS = new Set<RegisterPlanId>(["free", "starter", "pro"]);

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";
const PARENT_BASE_URL = process.env.NEXT_PUBLIC_PARENT_BASE_URL ?? "http://localhost:4006";
const PARENT_AUTHORIZE_URL =
  process.env.NEXT_PUBLIC_PARENT_AUTHORIZE_URL ?? "http://localhost:4007/oauth/authorize";
const FALLBACK_CHILD_CALLBACK_URL = "http://localhost:4005/auth/callback";
const CHILD_SOURCE_KEY = process.env.NEXT_PUBLIC_CHILD_SOURCE_KEY ?? "creative-child";
const CLIENT_ID = "creative";
const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{10,}$/;

export default function SignInPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<Mode>("signin");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [registerStep, setRegisterStep] = useState<RegisterStep>(2);
  const [selectedPlan, setSelectedPlan] = useState<RegisterPlanId>(DEFAULT_PLAN);
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerName, setRegisterName] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "processing" | "success">("idle");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const callbackUrl = searchParams?.get("callbackUrl") ?? "/dashboard";
  const hasInitializedIntent = useRef(false);
  const [showSignInConfirm, setShowSignInConfirm] = useState(false);
  const [showSignUpConfirm, setShowSignUpConfirm] = useState(false);
  const hasAutoOpenedSignIn = useRef(false);

  const openRegister = (planOverride?: RegisterPlanId) => {
    setMode("register");
    setError(null);
    setRegisterStep(2);
    setSelectedPlan(planOverride ?? DEFAULT_PLAN);
    setRegisterEmail("");
    setRegisterName("");
    setRegisterPassword("");
    setRegisterError(null);
    setPaymentStatus("idle");
    setForgotEmail("");
    setForgotError(null);
    setForgotSuccess(false);
    setForgotLoading(false);
  };

  const openForgotPassword = () => {
    setMode("forgot");
    setError(null);
    setForgotEmail("");
    setForgotError(null);
    setForgotSuccess(false);
  };

  useEffect(() => {
    if (hasInitializedIntent.current) {
      return;
    }
    if (!searchParams) {
      return;
    }

    const registerIntent = searchParams.get("register");
    const planIntent = searchParams.get("plan")?.toLowerCase() as RegisterPlanId | undefined;
    const shouldRegister =
      registerIntent !== null &&
      registerIntent.toLowerCase() !== "false" &&
      registerIntent !== "0";

    if (shouldRegister) {
      hasInitializedIntent.current = true;
      if (planIntent) {
        const planMatch = registerPlanOptions.find((option) => option.id === planIntent);
        if (planMatch) {
          openRegister(planMatch.id);
          return;
        }
      }
      openRegister();
    }
  }, [searchParams]);

  useEffect(() => {
    if (
      mode === "register" &&
      !registerPlanOptions.some((option) => option.id === selectedPlan)
    ) {
      setSelectedPlan(DEFAULT_PLAN);
    }
  }, [mode, selectedPlan]);

  const backToSignIn = () => {
    setMode("signin");
    setRegisterStep(2);
    setSelectedPlan(DEFAULT_PLAN);
    setRegisterError(null);
    setPaymentStatus("idle");
    setRegisterLoading(false);
    setForgotEmail("");
    setForgotError(null);
    setForgotSuccess(false);
    setForgotLoading(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("user-password") ?? "").trim();
    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }

    setLoading(true);
    const response = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl
    });
    setLoading(false);

    if (response?.error) {
      setError("Invalid email or password.");
      return;
    }

    router.push(response?.url ?? callbackUrl);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    await signIn("google", { callbackUrl: "/dashboard" });
    setLoading(false);
  };

  const handleForgotSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = forgotEmail.trim().toLowerCase();
    if (!normalized) {
      setForgotError("Enter a valid email to continue.");
      return;
    }

    setForgotLoading(true);
    setForgotError(null);
    setForgotSuccess(false);

    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      setForgotSuccess(true);
    } catch (err) {
      console.error("Forgot password flow failed", err);
      setForgotError("We couldn't process the request. Please try again.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handlePlanSelect = (plan: RegisterPlanId) => {
    setSelectedPlan(plan);
    setRegisterStep(2);
    setRegisterError(null);
    setPaymentStatus("idle");
  };

  const handleRegisterSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = registerEmail.trim().toLowerCase();
    if (!normalizedEmail) {
      setRegisterError("Enter a valid email address to continue.");
      return;
    }

    if (!strongPasswordRegex.test(registerPassword.trim())) {
      setRegisterError(
        "Choose a stronger password (10+ chars, upper & lower case, number, special symbol)."
      );
      return;
    }

    setRegisterEmail(normalizedEmail);
    setRegisterLoading(true);
    setRegisterError(null);
    setPaymentStatus("processing");

    try {
      const response = await fetch(`${apiBase}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: normalizedEmail,
          plan: selectedPlan,
          name: registerName.trim() || undefined,
          password: registerPassword.trim()
        })
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error((data as any)?.error ?? "Registration failed. Please try again.");
      }

      setPaymentStatus("success");
      const destination =
        callbackUrl && callbackUrl !== "/dashboard"
          ? `${callbackUrl}${callbackUrl.includes("?") ? "&" : "?"}plan=${selectedPlan}`
          : `/dashboard?plan=${selectedPlan}`;
      const signInResult = await signIn("register", {
        email: normalizedEmail,
        plan: selectedPlan,
        name: registerName.trim(),
        redirect: false,
        callbackUrl: destination
      });

      if (signInResult?.error) {
        setRegisterError(
          "Your account is ready, but we could not start a session. Please try signing in again."
        );
        return;
      }

      router.push(signInResult?.url ?? destination);
    } catch (err) {
      console.error("Registration failed", err);
      setPaymentStatus("idle");
      setRegisterError(
        err instanceof Error ? err.message : "Registration failed. Please try again."
      );
    } finally {
      setRegisterLoading(false);
    }
  };

  const selectedPlanDetails =
    registerPlanOptions.find((option) => option.id === selectedPlan) ?? registerPlanOptions[0];
  const passwordIsStrong = strongPasswordRegex.test(registerPassword.trim());

  const redirectToParentLogin = async () => {
    const redirectUri = `${window.location.origin}/auth/callback`;
    const state = createState();
    const { verifier, challenge } = await createPkcePair();
    const verifierKey = `pkce_verifier:${state}`;
    const tsKey = `pkce_ts:${state}`;
    sessionStorage.setItem(verifierKey, verifier);
    sessionStorage.setItem(tsKey, String(Date.now()));
    sessionStorage.setItem("pkce_last_state", state);
    localStorage.setItem(verifierKey, verifier);
    localStorage.setItem(tsKey, String(Date.now()));
    localStorage.setItem("pkce_last_state", state);
    document.cookie = `pkce_last_state=${state}; path=/; SameSite=Lax`;
    document.cookie = `pkce_verifier_${state}=${verifier}; path=/; SameSite=Lax`;
    const destination = buildAuthorizeUrl({
      authorizeBaseUrl: PARENT_AUTHORIZE_URL,
      clientId: CLIENT_ID,
      redirectUri,
      state,
      codeChallenge: challenge,
      additionalParams: { prompt: "login" },
    });
    window.location.href = destination;
  };

  const redirectToParentSignup = async () => {
    const state = createState();
    const { verifier, challenge } = await createPkcePair();
    const verifierKey = `pkce_verifier:${state}`;
    const tsKey = `pkce_ts:${state}`;

    // Store PKCE verifier in multiple locations for reliability
    sessionStorage.setItem(verifierKey, verifier);
    sessionStorage.setItem(tsKey, String(Date.now()));
    sessionStorage.setItem("pkce_last_state", state);
    localStorage.setItem(verifierKey, verifier);
    localStorage.setItem(tsKey, String(Date.now()));
    localStorage.setItem("pkce_last_state", state);
    document.cookie = `pkce_last_state=${state}; path=/; SameSite=Lax`;
    document.cookie = `pkce_verifier_${state}=${verifier}; path=/; SameSite=Lax`;

    // Redirect to parent's signup PAGE (not OAuth endpoint) with PKCE parameters
    // The parent signup page will complete registration and then redirect to OAuth authorize
    const destination = buildParentAuthUrl("signup", selectedPlan, {
      state,
      challenge
    });

    window.location.href = destination;
  };

  const redirectToHome = () => {
    window.location.href = "/";
  };

  const normalizePlanKey = (planKey: RegisterPlanId) => {
    return ALLOWED_PARENT_PLAN_KEYS.has(planKey) ? planKey : DEFAULT_PLAN;
  };

  const resolveChildCallbackUrl = () => {
    if (process.env.NEXT_PUBLIC_CHILD_CALLBACK_URL) {
      return process.env.NEXT_PUBLIC_CHILD_CALLBACK_URL;
    }
    if (typeof window !== "undefined") {
      return `${window.location.origin}/auth/callback`;
    }
    return FALLBACK_CHILD_CALLBACK_URL;
  };

  const buildParentAuthUrl = (
    action: "login" | "signup",
    planKey?: RegisterPlanId,
    pkceParams?: { state: string; challenge: string }
  ) => {
    const url = new URL(`/auth/${action}`, PARENT_BASE_URL);
    url.searchParams.set("client_id", CLIENT_ID);
    url.searchParams.set("redirect_uri", resolveChildCallbackUrl());
    url.searchParams.set("source", CHILD_SOURCE_KEY);

    // Add PKCE parameters if provided
    if (pkceParams) {
      url.searchParams.set("state", pkceParams.state);
      url.searchParams.set("code_challenge", pkceParams.challenge);
      url.searchParams.set("code_challenge_method", "S256");
    }

    // Add plan for signup
    if (action === "signup" && planKey) {
      const normalizedPlanKey = normalizePlanKey(planKey);
      url.searchParams.set("plan", normalizedPlanKey);
    }

    return url.toString();
  };

  // After logout, go straight to the Creative landing page instead of showing a blank screen
  useEffect(() => {
    if (searchParams?.get("logout") === "true") {
      window.location.replace("/");
    }
  }, [searchParams]);

  useEffect(() => {
    const registerIntent = searchParams?.get("register");
    const shouldRegister =
      registerIntent !== null &&
      registerIntent?.toLowerCase() !== "false" &&
      registerIntent !== "0";

    // Don't auto-open the OAuth modal when the user just logged out — let them
    // choose to sign in again manually rather than silently re-authenticating.
    const justLoggedOut = searchParams?.get("logout") === "true";

    if (mode !== "signin" || hasAutoOpenedSignIn.current || shouldRegister || justLoggedOut) {
      return;
    }
    hasAutoOpenedSignIn.current = true;
    setShowSignInConfirm(true);
  }, [mode, searchParams]);

  useEffect(() => {
    if (mode === "register") {
      setShowSignInConfirm(false);
    }
  }, [mode]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden overflow-y-auto bg-gradient-to-br from-[#0F172A] via-[#0B1220] to-[#020617] px-4 py-6">
      <div className="absolute inset-0 -z-20">
        <div className="pointer-events-none absolute inset-0 animate-[pulse_14s_ease-in-out_infinite] bg-[radial-gradient(circle_at_20%_20%,rgba(99,102,241,0.25),transparent_45%),radial-gradient(circle_at_80%_0%,rgba(236,72,153,0.2),transparent_50%),radial-gradient(circle_at_50%_80%,rgba(34,197,94,0.15),transparent_55%)]" />
      </div>
      <div className="absolute -z-10 h-96 w-96 rounded-full bg-gradient-to-br from-indigo-500/40 via-purple-500/30 to-pink-500/25 blur-3xl" />

      {mode === "register" && (
        <div className="relative w-full max-w-4xl space-y-8 rounded-2xl border border-white/10 bg-white/10 px-6 py-8 shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:px-10 sm:py-12">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-indigo-300">
                Sign Up
              </p>
              <h1 className="text-2xl font-semibold text-slate-100">
                Choose a plan to continue
              </h1>
              <p className="text-sm text-slate-400">
                Plan selection is only required during sign up.
              </p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <Button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setShowSignInConfirm(true);
                }}
                variant="default"
                className="rounded-full px-4 py-2 text-sm font-semibold"
              >
                Sign in
              </Button>
              <Button
                type="button"
                onClick={() => setMode("register")}
                variant="default"
                className="rounded-full px-4 py-2 text-sm font-semibold"
              >
                Sign up
              </Button>
            </div>
          </div>

          <>
            <div className="space-y-6">
              <p className="text-sm text-slate-300">
                Choose the subscription that matches your creative momentum.
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {registerPlanOptions.map((plan) => {
                  const isSelected = selectedPlan === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => handlePlanSelect(plan.id)}
                      className={`group flex h-full flex-col justify-between rounded-2xl border px-5 py-6 text-left transition focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                        isSelected
                          ? "border-indigo-400/80 bg-indigo-500/20 shadow-xl shadow-indigo-500/20"
                          : "border-white/10 bg-white/5 hover:border-indigo-400/60 hover:bg-indigo-500/10"
                      }`}
                    >
                      <div className="space-y-4">
                        <div>
                          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-indigo-300">
                            {plan.label}
                          </p>
                          <p className="mt-2 text-3xl font-semibold text-slate-100">
                            {plan.price}
                          </p>
                        </div>
                        <p className="text-sm text-slate-300">{plan.description}</p>
                        <ul className="space-y-2 text-sm text-slate-400">
                          {plan.perks.map((perk) => (
                            <li key={perk} className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                              {perk}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <span className="mt-6 inline-flex items-center text-sm font-semibold text-indigo-200 transition group-hover:text-white">
                        Select {plan.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-indigo-200">
                  Selected Plan
                </p>
                <h2 className="mt-2 text-2xl font-semibold text-white">
                  {selectedPlanDetails.label}
                </h2>
                <p className="text-sm text-indigo-100/80">{selectedPlanDetails.description}</p>
              </div>
              <div className="flex flex-col gap-3 sm:items-end">
                <p className="text-3xl font-semibold text-white">{selectedPlanDetails.price}</p>
                <Button
                  type="button"
                  onClick={() => setShowSignUpConfirm(true)}
                  className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-6 py-2 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-indigo-300"
                >
                  Continue to Sign Up
                </Button>
              </div>
            </div>
          </>
        )}

        <p className="text-[11px] text-slate-500">
          By continuing you agree to our{" "}
          <Link
            href="/privacy-policy"
            className="text-indigo-300 underline decoration-indigo-400/70 underline-offset-2 transition hover:text-indigo-200"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            href="/terms-and-conditions"
            className="text-indigo-300 underline decoration-indigo-400/70 underline-offset-2 transition hover:text-indigo-200"
          >
            Terms &amp; Conditions
          </Link>
          .
        </p>
        </div>
      )}

      <Dialog
        open={showSignInConfirm}
        onOpenChange={(open) => {
          if (open) {
            return;
          }
          setShowSignInConfirm(false);
          redirectToHome();
        }}
      >
        <DialogContent className="max-w-md border-white/10 bg-slate-950/95 text-slate-100">
          <DialogHeader>
            <DialogTitle>Secure Authentication</DialogTitle>
            <DialogDescription className="text-slate-400">
              To ensure account security, all logins are handled through the main Front Cloud
              application. Please authenticate there to unlock Creative features.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              onClick={redirectToParentLogin}
              className="rounded-full bg-sky-500 text-white hover:bg-sky-400"
            >
              Authenticate Securely
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={redirectToHome}
              className="text-slate-300 hover:text-white"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showSignUpConfirm}
        onOpenChange={(open) => {
          if (open) {
            return;
          }
          setShowSignUpConfirm(false);
          redirectToHome();
        }}
      >
        <DialogContent className="max-w-md border-white/10 bg-slate-950/95 text-slate-100">
          <DialogHeader>
            <DialogTitle>Secure Authentication</DialogTitle>
            <DialogDescription className="text-slate-400">
              To ensure account security, all logins are handled through the main Front Cloud
              application. Please authenticate there to unlock Creative features.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              onClick={redirectToParentSignup}
              className="rounded-full bg-sky-500 text-white hover:bg-sky-400"
            >
              Authenticate Securely
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={redirectToHome}
              className="text-slate-300 hover:text-white"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/*
        Original sign-in/register/forgot flows are intentionally commented out for now.
        Parent app handles authentication; keep this code for later reuse.

        {mode === "signin" && ( ... )}
        {mode === "register" && ( ... )}
        {mode === "forgot" && ( ... )}
      */}
    </div>
  );
}

/*
Legacy auth UI (kept for later re-enable):

{mode === "signin" && (
  <form
    onSubmit={handleSubmit}
    className="relative w-full max-w-md space-y-6 rounded-2xl border border-white/10 bg-white/10 px-6 py-8 shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:px-8 sm:py-10"
  >
    <div className="space-y-3 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.35em] text-indigo-300">
        Sign In
      </p>
      <h1 className="text-2xl font-semibold text-slate-100">
        Welcome Back to Front Cloud Creative
      </h1>
      <p className="text-sm text-slate-400">Access your creative intelligence workspace.</p>
    </div>

    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="email" className="block text-sm font-medium text-slate-300">
          Work email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={loading}
          className="w-full rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 shadow-inner placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/70"
          placeholder="you@company.com"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="user-password" className="block text-sm font-medium text-slate-300">
          Password
        </label>
        <input
          id="user-password"
          name="user-password"
          type="password"
          autoComplete="current-password"
          required
          disabled={loading}
          className="w-full rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 shadow-inner placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/70"
        />
      </div>
      <div className="text-right">
        <button
          type="button"
          onClick={openForgotPassword}
          className="text-xs font-semibold text-indigo-300 transition hover:text-indigo-200"
        >
          Forgot password?
        </button>
      </div>
    </div>

    {error && <p className="text-sm text-rose-400">{error}</p>}

    <Button
      type="submit"
      className="w-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-indigo-300"
      disabled={loading}
    >
      {loading ? "Signing in..." : "Sign in"}
    </Button>

    <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-slate-400/70">
      <span className="h-px flex-1 bg-slate-500/40" />
      or
      <span className="h-px flex-1 bg-slate-500/40" />
    </div>

    <Button
      type="button"
      variant="ghost"
      onClick={handleGoogleSignIn}
      className="w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
      disabled={loading}
    >
      Continue with Google
    </Button>

    <div className="space-y-3 pt-2 text-center">
      <p className="text-sm text-slate-400">
        {`Don't have an account? `}
        <button
          type="button"
          onClick={openRegister}
          className="font-semibold text-indigo-300 transition hover:text-indigo-200"
        >
          Register
        </button>
      </p>
      <p className="text-[11px] text-slate-500">
        By continuing you agree to our{" "}
        <Link
          href="/privacy-policy"
          className="text-indigo-300 underline decoration-indigo-400/70 underline-offset-2 transition hover:text-indigo-200"
        >
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link
          href="/terms-and-conditions"
          className="text-indigo-300 underline decoration-indigo-400/70 underline-offset-2 transition hover:text-indigo-200"
        >
          Terms &amp; Conditions
        </Link>
        .
      </p>
    </div>
  </form>
)}

{mode === "register" && (
  <div className="relative w-full max-w-3xl space-y-8 rounded-2xl border border-white/10 bg-white/10 px-6 py-8 shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:px-10 sm:py-12">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-indigo-300">
          Register
        </p>
        <h1 className="text-2xl font-semibold text-slate-100">
          Launch your Front Cloud Creative Workspace
        </h1>
        <p className="text-sm text-slate-400">
          Select a plan, confirm your email, and we will simulate your payment instantly.
        </p>
      </div>
      <Button
        type="button"
        onClick={backToSignIn}
        className="self-end rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
      >
        Back to sign in
      </Button>
    </div>

    {registerStep === 1 && (
      <div className="space-y-6">
        <p className="text-sm text-slate-300">
          Choose the subscription that matches your creative momentum.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {registerPlanOptions.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => handlePlanSelect(plan.id)}
                className={`group flex h-full flex-col justify-between rounded-2xl border px-5 py-6 text-left transition focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
                  isSelected
                    ? "border-indigo-400/80 bg-indigo-500/20 shadow-xl shadow-indigo-500/20"
                    : "border-white/10 bg-white/5 hover:border-indigo-400/60 hover:bg-indigo-500/10"
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.25em] text-indigo-300">
                      {plan.label}
                    </p>
                    <p className="mt-2 text-3xl font-semibold text-slate-100">{plan.price}</p>
                  </div>
                  <p className="text-sm text-slate-300">{plan.description}</p>
                  <ul className="space-y-2 text-sm text-slate-400">
                    {plan.perks.map((perk) => (
                      <li key={perk} className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                        {perk}
                      </li>
                    ))}
                  </ul>
                </div>
                <span className="mt-6 inline-flex items-center text-sm font-semibold text-indigo-200 transition group-hover:text-white">
                  Select {plan.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    )}

    {registerStep === 2 && (
      <form onSubmit={handleRegisterSubmit} className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-indigo-400/40 bg-indigo-500/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-indigo-200">
              Selected Plan
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-white">
              {selectedPlanDetails.label}
            </h2>
            <p className="text-sm text-indigo-100/80">{selectedPlanDetails.description}</p>
          </div>
          <p className="text-3xl font-semibold text-white">{selectedPlanDetails.price}</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="register-email" className="block text-sm font-medium text-slate-200">
              Work email
            </label>
            <input
              id="register-email"
              name="register-email"
              type="email"
              required
              value={registerEmail}
              onChange={(event) => setRegisterEmail(event.target.value)}
              disabled={registerLoading}
              className="w-full rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 shadow-inner placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/70"
              placeholder="you@company.com"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="register-name" className="block text-sm font-medium text-slate-200">
              Full name <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="register-name"
              name="register-name"
              type="text"
              value={registerName}
              onChange={(event) => setRegisterName(event.target.value)}
              disabled={registerLoading}
              className="w-full rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 shadow-inner placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/70"
              placeholder="Taylor Creative"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="register-password" className="block text-sm font-medium text-slate-200">
              Create password
            </label>
            <input
              id="register-password"
              name="register-password"
              type="password"
              value={registerPassword}
              onChange={(event) => setRegisterPassword(event.target.value)}
              disabled={registerLoading}
              className="w-full rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 shadow-inner placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/70"
              autoComplete="new-password"
              placeholder="Strong password (10+ chars)"
            />
            <p className="text-xs text-slate-400">
              Use at least 10 characters with uppercase, lowercase, number, and special symbol.
            </p>
            {registerPassword && !passwordIsStrong && (
              <p className="text-xs text-rose-400">Password is not strong enough yet.</p>
            )}
          </div>
        </div>

        {registerError && <p className="text-sm text-rose-400">{registerError}</p>}
        {paymentStatus === "processing" && (
          <p className="text-sm text-indigo-200">
            Processing your secure payment... This only takes a moment.
          </p>
        )}
        {paymentStatus === "success" && (
          <p className="text-sm text-emerald-300">
            Payment confirmed! Finalizing your workspace experience.
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            onClick={() => setRegisterStep(1)}
            className="rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            disabled={registerLoading}
          >
            Change plan
          </Button>
          <Button
            type="submit"
            className="rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-6 py-2 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-indigo-300"
            disabled={registerLoading || !passwordIsStrong}
          >
            {registerLoading ? "Creating your account..." : `Start ${selectedPlanDetails.label}`}
          </Button>
        </div>
      </form>
    )}

    <div className="space-y-3 text-center">
      <p className="text-sm text-slate-400">
        Already have an account?{" "}
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setShowSignInConfirm(true);
          }}
          className="font-semibold text-indigo-300 transition hover:text-indigo-200"
        >
          Sign in
        </button>
      </p>
      <p className="text-[11px] text-slate-500">
        By continuing you agree to our{" "}
        <Link
          href="/privacy-policy"
          className="text-indigo-300 underline decoration-indigo-400/70 underline-offset-2 transition hover:text-indigo-200"
        >
          Privacy Policy
        </Link>{" "}
        and{" "}
        <Link
          href="/terms-and-conditions"
          className="text-indigo-300 underline decoration-indigo-400/70 underline-offset-2 transition hover:text-indigo-200"
        >
          Terms &amp; Conditions
        </Link>
        .
      </p>
    </div>
  </div>
)}

{mode === "forgot" && (
  <form
    onSubmit={handleForgotSubmit}
    className="relative w-full max-w-md space-y-6 rounded-2xl border border-white/10 bg-white/10 px-6 py-8 shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:px-8 sm:py-10"
  >
    <div className="space-y-3 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.35em] text-indigo-300">
        Reset Password
      </p>
      <h1 className="text-2xl font-semibold text-slate-100">Forgot your password?</h1>
      <p className="text-sm text-slate-400">
        Enter your email and we will send a reset link to get you back in.
      </p>
    </div>

    <div className="space-y-2">
      <label htmlFor="forgot-email" className="block text-sm font-medium text-slate-300">
        Work email
      </label>
      <input
        id="forgot-email"
        name="forgot-email"
        type="email"
        autoComplete="email"
        required
        value={forgotEmail}
        onChange={(event) => setForgotEmail(event.target.value)}
        disabled={forgotLoading || forgotSuccess}
        className="w-full rounded-lg border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-sm text-slate-100 shadow-inner placeholder:text-slate-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500/70"
        placeholder="you@company.com"
      />
    </div>

    {forgotError && <p className="text-sm text-rose-400">{forgotError}</p>}
    {forgotSuccess && (
      <p className="text-sm text-emerald-300">
        If an account exists for {forgotEmail.trim().toLowerCase()}, you'll receive a reset link
        shortly.
      </p>
    )}

    <Button
      type="submit"
      className="w-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 focus-visible:ring-2 focus-visible:ring-indigo-300"
      disabled={forgotLoading}
    >
      {forgotLoading ? "Sending..." : forgotSuccess ? "Resend link" : "Send reset link"}
    </Button>

    <Button
      type="button"
      variant="ghost"
      onClick={backToSignIn}
      className="mx-auto block rounded-full px-4 py-2 text-sm font-semibold text-indigo-300 transition hover:text-indigo-200"
    >
      Back to sign in
    </Button>
  </form>
)}
*/
