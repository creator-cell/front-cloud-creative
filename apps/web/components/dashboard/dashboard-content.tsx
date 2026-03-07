"use client";

import Link from "next/link";
import { ArrowUpRight, BarChart3, FileText, Layers3, LibraryBig, Sparkles, Wand2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

type UsageData = {
  tokensIn: number;
  tokensOut: number;
  generations: number;
  softWarned: boolean;
  totalAllocatedTokens: number;
  tokenBalance: number;
  availableTokens: number;
  quota: number;
};

type WalletTransaction = {
  id: string;
  type: string;
  direction: "credit" | "debit" | "hold";
  amountTokens: number;
  source: string | null;
  createdAt: string;
};

type DashboardContentProps = {
  usage: UsageData;
  walletItems: WalletTransaction[];
  activeProjects: number;
  brandVoiceCount: number;
  tokensUsed: number;
  availableTokens: number;
  totalAllocated: number;
  usagePercent: number;
};

const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export const DashboardContent = ({
  usage,
  walletItems,
  activeProjects,
  brandVoiceCount,
  tokensUsed,
  availableTokens,
  totalAllocated,
  usagePercent,
}: DashboardContentProps) => {
  const { t } = useLanguage();

  const statCards = [
    {
      title: t("dashboard.generationsTitle"),
      value: usage.generations.toLocaleString(),
      meta:
        usage.generations === 1
          ? t("dashboard.generationMeta_one")
          : t("dashboard.generationMeta_other", { count: usage.generations.toLocaleString() }),
      Icon: Wand2,
    },
    {
      title: t("dashboard.tokensUsedTitle"),
      value: compactNumber.format(tokensUsed),
      meta: t("dashboard.tokensAvailable", { count: compactNumber.format(availableTokens) }),
      Icon: BarChart3,
    },
    {
      title: t("dashboard.activeProjectsTitle"),
      value: activeProjects.toLocaleString(),
      meta:
        activeProjects === 1
          ? t("dashboard.projectMeta_one")
          : t("dashboard.projectMeta_other", { count: activeProjects.toLocaleString() }),
      Icon: FileText,
    },
    {
      title: t("dashboard.brandVoicesTitle"),
      value: brandVoiceCount.toLocaleString(),
      meta:
        brandVoiceCount === 1
          ? t("dashboard.brandVoiceMeta_one")
          : t("dashboard.brandVoiceMeta_other", { count: brandVoiceCount.toLocaleString() }),
      Icon: Layers3,
    },
  ];

  const quickActions = [
    {
      title: t("dashboard.quickActionAdCopy"),
      description: t("dashboard.quickActionAdCopyDesc"),
      href: "/generate?template=ad-copy",
      Icon: Sparkles,
    },
    {
      title: t("dashboard.quickActionProjects"),
      description: t("dashboard.quickActionProjectsDesc"),
      href: "/projects",
      Icon: Layers3,
    },
    {
      title: t("dashboard.quickActionBrandVoice"),
      description: t("dashboard.quickActionBrandVoiceDesc"),
      href: "/brand-voice",
      Icon: LibraryBig,
    },
  ];

  return (
    <div className="space-y-2 pb-3">
      <section className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ title, value, meta, Icon }) => (
          <Card key={title} className="rounded-2xl border-slate-200 p-3.5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
                <p className="mt-1 text-xl font-semibold text-slate-900">{value}</p>
                <p className="mt-1 text-[0.7rem] font-medium text-slate-500">{meta}</p>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-sky-50 text-sky-500">
                <Icon className="h-3.5 w-3.5" />
              </div>
            </div>
          </Card>
        ))}
      </section>

      <section className="grid gap-2.5 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <Card className="rounded-2xl border-slate-200 p-3.5 shadow-sm">
          <CardHeader className="mb-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <BarChart3 className="h-4 w-4 text-sky-500" />
              {t("dashboard.usageOverview")}
            </div>
            <CardTitle className="text-sm font-medium text-slate-500">
              {t("dashboard.monthlyTokenUsage")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5 text-slate-600">
            <div>
              <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
                <span>{t("dashboard.usageLabel")}</span>
                <span>
                  {availableTokens.toLocaleString()} / {totalAllocated.toLocaleString()}
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-sky-500" style={{ width: `${usagePercent * 100}%` }} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">{t("dashboard.inputTokens")}</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {usage.tokensIn.toLocaleString()}{" "}
                  <span className="text-sm font-normal text-slate-500">{t("dashboard.tokens")}</span>
                </p>
                <p className="text-xs text-slate-500">{t("dashboard.inputTokensDesc")}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">{t("dashboard.outputTokens")}</p>
                <p className="mt-1 text-lg font-semibold text-slate-900">
                  {usage.tokensOut.toLocaleString()}{" "}
                  <span className="text-sm font-normal text-slate-500">{t("dashboard.tokens")}</span>
                </p>
                <p className="text-xs text-slate-500">{t("dashboard.outputTokensDesc")}</p>
              </div>
            </div>
            {usage.softWarned && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-700">
                {t("dashboard.tokenWarning")}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 p-3.5 shadow-sm">
          <CardHeader className="mb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <Sparkles className="h-4 w-4 text-sky-500" />
              {t("dashboard.recentWallet")}
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="space-y-2">
              {walletItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-5 text-center text-sm text-slate-500">
                  {t("dashboard.noWalletTx")}
                </div>
              ) : (
                walletItems.map((item) => {
                  const amountPrefix = item.direction === "debit" ? "-" : item.direction === "credit" ? "+" : "";
                  const amountDisplay = `${amountPrefix}${item.amountTokens.toLocaleString()} ${t("dashboard.tokens")}`;
                  const timestamp = new Date(item.createdAt);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{item.type.replace(/_/g, " ")}</p>
                          <p className="text-xs text-slate-500">
                            {amountDisplay}
                            {item.source ? ` • ${item.source}` : ""}
                          </p>
                        </div>
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                          {timestamp.toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                        <ArrowUpRight className="h-4 w-4 text-slate-300" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <Button
              asChild
              variant="secondary"
              className="w-full justify-center border border-slate-200 bg-white text-sm text-slate-600 hover:border-sky-200 hover:text-slate-700"
            >
              <Link href="/wallet">{t("dashboard.viewAllWallet")}</Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {quickActions.map(({ title, description, href, Icon }) => (
          <Card key={href} className="rounded-2xl border-slate-200 p-4 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-500">{description}</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-500">
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <Link
              href={href}
              className="mt-3 inline-flex w-fit items-center rounded-full border border-slate-200 px-4 py-1.5 text-sm font-medium text-slate-600 transition hover:border-sky-200 hover:text-sky-600"
            >
              {t("dashboard.open")}
            </Link>
          </Card>
        ))}
      </section>
    </div>
  );
};
