"use client";

import { useMemo } from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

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

export const DashboardTopbar = ({ plan, userName }: DashboardTopbarProps) => {
  const planLabel = useMemo(() => formatPlanLabel(plan), [plan]);
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4004";

  const handleLogout = async () => {
    // Clear child API session cookie (creative_session)
    await fetch(`${apiBase}/auth/logout`, {
      method: "POST",
      credentials: "include"
    }).catch(() => {});

    // Clear NextAuth session (if any)
    await signOut({ redirect: false }).catch(() => {});

    // Redirect to signin with logout flag so the page doesn't auto-open the OAuth modal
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
          <Button className="rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400">
            Create Content
          </Button>
          <Button
            variant="secondary"
            className="px-3 py-2 text-sm"
            onClick={handleLogout}
          >
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
};
