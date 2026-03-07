"use client";

import { useMemo } from "react";
import { signOut } from "next-auth/react";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

type DashboardTopbarProps = {
  plan: string;
  userName?: string | null;
};

const formatPlanLabel = (plan: string) => {
  if (!plan) return "starter plan";
  const normalized = plan.toLowerCase();
  if (normalized.includes("starter")) return "starter plan";
  return `${normalized} plan`;
};

const CHILD_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";

const CORE_LOGOUT_URL = (() => {
  const authorizeUrl =
    process.env.NEXT_PUBLIC_PARENT_AUTHORIZE_URL ??
    "http://localhost:4007/oauth/authorize";
  return authorizeUrl.replace(/\/oauth\/authorize$/, "/oauth/logout");
})();

export const DashboardTopbar = ({ plan, userName }: DashboardTopbarProps) => {
  const planLabel = useMemo(() => formatPlanLabel(plan), [plan]);
  const { t, toggleLanguage } = useLanguage();

  const handleLogout = async () => {
    // 1. Clear the child app's session cookie
    await fetch(`${CHILD_API_BASE}/auth/logout`, {
      method: "POST",
      credentials: "include",
    }).catch(() => {});

    // 2. Clear the Core parent session cookie so the next login
    //    cannot silently reuse the old session
    await fetch(CORE_LOGOUT_URL, {
      method: "POST",
      credentials: "include",
    }).catch(() => {});

    // 3. Clear NextAuth session (if any)
    await signOut({ redirect: false }).catch(() => {});

    // 4. Redirect to sign-in with ?logout=true so the page
    //    does not auto-open the OAuth dialog
    window.location.replace("/signin?logout=true");
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex items-center justify-between px-5 py-3 lg:px-8">
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold capitalize text-sky-600">
            {planLabel}
          </span>
          {userName ? <span className="text-sm text-slate-500">{userName}</span> : null}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:border-slate-300"
            title="Switch language"
          >
            <Globe className="h-3.5 w-3.5 text-slate-400" />
            {t("topbar.langSwitch")}
          </button>
          <Button
            variant="secondary"
            className="px-3 py-2 text-sm"
            onClick={handleLogout}
          >
            {t("topbar.logout")}
          </Button>
        </div>
      </div>
    </header>
  );
};
