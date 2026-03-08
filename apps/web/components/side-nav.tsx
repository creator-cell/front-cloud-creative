"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { clsx } from "clsx";
import {
  LayoutDashboard,
  FolderKanban,
  Sparkles,
  MicVocal,
  Bot,
  CreditCard,
  Settings,
  ChevronDown,
  Wallet as WalletIcon,
  User,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLanguage } from "@/contexts/language-context";

type NavLink = {
  href: string;
  label: string;
  Icon: LucideIcon;
  allowedRoles?: string[];
  children?: NavLink[];
};

type UsageSummary = {
  monthKey: string;
  tokensIn: number;
  tokensOut: number;
  generations: number;
  quota: number;
  softWarned: boolean;
  availableTokens: number;
  totalAllocatedTokens: number;
};

type TFn = (key: Parameters<ReturnType<typeof useLanguage>["t"]>[0]) => string;

type CookieUser = {
  name?: string;
  email?: string;
  plan?: string;
};

type RecentChat = {
  conversationId: string | null;
  title: string;
  createdAt: string;
};

const buildNavLinks = (t: TFn): NavLink[] => [
  { href: "/dashboard", label: t("nav.dashboard"), Icon: LayoutDashboard },
  { href: "/projects", label: t("nav.projects"), Icon: FolderKanban },
  {
    href: "#front-cloud-ai",
    label: t("nav.frontCloudAI"),
    Icon: Sparkles,
    children: [
      { href: "/brand-voice", label: t("nav.brandVoice"), Icon: MicVocal },
      { href: "/chat/single", label: t("nav.aiAnalysis"), Icon: Bot },
    ],
  },
];

export const SideNav = () => {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { t } = useLanguage();
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [cookieUser, setCookieUser] = useState<CookieUser | null>(null);
  const [recentChats, setRecentChats] = useState<RecentChat[]>([]);
  const roles = session?.user?.roles?.map((role) => role.toLowerCase()) ?? [];

  // Fetch recent chats
  useEffect(() => {
    fetch("/api/chat/recents")
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { recents: RecentChat[] };
        setRecentChats(data.recents ?? []);
      })
      .catch(() => undefined);
  }, [pathname]);

  // Fetch user info from server for OAuth users who don't have a NextAuth session
  useEffect(() => {
    if (session?.user) return;
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as CookieUser;
        setCookieUser(data);
      })
      .catch(() => undefined);
  }, [session?.user]);

  const currentUser = session?.user ?? cookieUser;

  const navLinks = useMemo(() => buildNavLinks(t), [t]);

  const visibleLinks = navLinks.filter(({ allowedRoles }) => {
    if (!allowedRoles?.length) return true;
    if (!roles.length) return false;
    return allowedRoles.some((role) => roles.includes(role));
  });

  useEffect(() => {
    const controller = new AbortController();
    setLoadingUsage(true);

    fetch("/api/usage/me", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(errorText || "Failed to load usage");
        }
        return (await response.json()) as UsageSummary;
      })
      .then((data) => {
        setUsage(data);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load usage summary", error);
        setUsage(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingUsage(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, []);

  const usageMetrics = useMemo(() => {
    if (!usage) {
      return {
        used: null as number | null,
        quota: null as number | null,
        available: null as number | null,
        percent: 0,
      };
    }
    const available = Math.max(usage.tokenBalance ?? usage.availableTokens ?? 0, 0);
    const used = (usage.tokensIn ?? 0) + (usage.tokensOut ?? 0);
    const quota = available + used || (usage.totalAllocatedTokens ?? usage.quota ?? 0);
    const percent = quota > 0 ? Math.min(Math.max(used / quota, 0), 1) : 0;
    return { used, quota, available, percent };
  }, [usage]);

  const planLabel = (currentUser?.plan ?? "starter").toUpperCase();

  return (
    <aside className="flex h-full w-full flex-col bg-white lg:sticky lg:top-0 lg:h-screen overflow-hidden">
      <div className="flex flex-1 flex-col overflow-y-auto min-h-0">
        <div className="flex items-center gap-2 px-3 pb-3 pt-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50">
            <Image src="/logo.svg" alt="Front Cloud Creative" width={18} height={18} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">Front Cloud</p>
            <p className="text-[10px] text-slate-500">{t("nav.platformSubtitle")}</p>
          </div>
        </div>
        <nav className="flex flex-col gap-0.5 px-2">
          {visibleLinks.map(({ href, label, Icon, children }) => {
            if (children && children.length > 0) {
              const visibleChildren = children.filter(({ allowedRoles: childRoles }) => {
                if (!childRoles?.length) return true;
                if (!roles.length) return false;
                return childRoles.some((role) => roles.includes(role));
              });

              if (visibleChildren.length === 0) return null;

              const isGroupActive = visibleChildren.some((child) => pathname === child.href);
              const isExpanded = expandedGroups[label] ?? isGroupActive;
              const toggleGroup = () =>
                setExpandedGroups((previous) => ({
                  ...previous,
                  [label]: !(previous[label] ?? isGroupActive),
                }));

              return (
                <div key={label} className="flex flex-col">
                  <div
                    className={clsx(
                      "flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-600",
                      isGroupActive && "bg-sky-50 text-sky-600"
                    )}
                    onClick={toggleGroup}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggleGroup();
                      }
                    }}
                    role="button"
                    aria-expanded={isExpanded}
                    tabIndex={0}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      {label}
                    </div>
                    <ChevronDown
                      className={clsx(
                        "h-3.5 w-3.5 text-slate-400 transition-transform duration-500 ease-in-out",
                        isExpanded ? "rotate-180" : "rotate-0"
                      )}
                    />
                  </div>
                  <div
                    className={clsx(
                      "ml-9 flex flex-col gap-1 overflow-hidden transition-all duration-500 ease-in-out",
                      isExpanded ? "mt-1 max-h-72 opacity-100" : "max-h-0 opacity-0 pointer-events-none"
                    )}
                    aria-hidden={!isExpanded}
                  >
                    {visibleChildren.map(({ href: childHref, label: childLabel, Icon: ChildIcon }) => {
                      const isActive = pathname === childHref;
                      return (
                        <Link
                          key={childHref}
                          href={childHref}
                          className={clsx(
                            "group flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs transition",
                            isActive
                              ? "bg-sky-50 text-sky-600 ring-1 ring-inset ring-sky-100"
                              : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                          )}
                        >
                          <ChildIcon
                            className={clsx(
                              "h-3.5 w-3.5 transition-colors duration-300",
                              isActive ? "text-sky-500" : "text-slate-400 group-hover:text-slate-600"
                            )}
                          />
                          {childLabel}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            }

            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={clsx(
                  "group flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition",
                  isActive
                    ? "bg-sky-50 text-sky-600 ring-1 ring-inset ring-sky-100"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                )}
              >
                <Icon
                  className={clsx(
                    "h-3.5 w-3.5 transition-colors",
                    isActive ? "text-sky-500" : "text-slate-400 group-hover:text-slate-600"
                  )}
                />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 px-2">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Recents
          </p>
          <div className="flex flex-col gap-0.5">
            {recentChats.length > 0 ? (
              recentChats.map((chat) => (
                <Link
                  key={chat.conversationId ?? chat.createdAt}
                  href="/chat/single"
                  className="group flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-slate-100"
                >
                  <MessageSquare className="h-3 w-3 shrink-0 text-slate-300 group-hover:text-slate-400" />
                  <span className="truncate text-[11px] text-slate-500 group-hover:text-slate-700">
                    {chat.title}
                  </span>
                </Link>
              ))
            ) : (
              <p className="px-2 py-1 text-[11px] text-slate-400">No recent chats</p>
            )}
          </div>
        </div>
      </div>
      <div className="mt-auto border-t border-slate-200 bg-slate-50 px-4 py-4">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t("nav.tokenUsage")}</p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/70">
          <div
            className="h-full rounded-full bg-sky-500 transition-all"
            style={{ width: `${usageMetrics.percent * 100}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] font-medium text-slate-600">
          <span>
            {usageMetrics.available !== null
              ? usageMetrics.available.toLocaleString()
              : loadingUsage
                ? "…"
                : "--"}
          </span>
          <span>
            {usageMetrics.quota !== null
              ? usageMetrics.quota.toLocaleString()
              : loadingUsage
                ? "…"
                : "--"}
          </span>
        </div>
        <span className="mt-3 inline-block rounded-full border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-600">
          {planLabel}
        </span>

        {currentUser && (
          <div className="mt-3 border-t border-slate-200 pt-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex w-full items-center gap-2 rounded-xl px-1.5 py-1.5 text-left transition hover:bg-slate-100">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-700 text-white text-[11px] font-semibold">
                    {(currentUser.name ?? currentUser.email ?? "?")
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? "")
                      .join("")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {currentUser.name ?? currentUser.email ?? "Account"}
                    </p>
                    <p className="truncate text-[10px] text-slate-400 capitalize">
                      {currentUser.plan ?? "starter"} plan
                    </p>
                  </div>
                  <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-48">
                <DropdownMenuItem asChild>
                  <Link href="/dashboard" className="flex items-center gap-2">
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    Dashboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/wallet" className="flex items-center gap-2">
                    <WalletIcon className="h-3.5 w-3.5" />
                    Wallet
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/billing" className="flex items-center gap-2">
                    <CreditCard className="h-3.5 w-3.5" />
                    Billing
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="flex items-center gap-2">
                    <Settings className="h-3.5 w-3.5" />
                    Settings
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    </aside>
  );
};
