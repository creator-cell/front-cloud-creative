import { redirect } from "next/navigation";
import { auth } from "@/lib/session";
import { serverApiFetch } from "@/lib/server-api";
import { DashboardContent } from "@/components/dashboard/dashboard-content";
import type { BrandVoiceSummary, ProjectSummary } from "@/lib/api/endpoints";

type UsageResponse = {
  monthKey: string;
  tokensIn: number;
  tokensOut: number;
  generations: number;
  quota: number;
  softWarned: boolean;
  availableTokens: number;
  holdTokens: number;
  totalAllocatedTokens: number;
  rechargeCount: number;
  rechargeTokens: number;
  tokenBalance: number;
  walletCurrency: string;
};


type WalletTransaction = {
  id: string;
  type: string;
  direction: "credit" | "debit" | "hold";
  amountTokens: number;
  currency: string | null;
  amountFiatCents: number | null;
  source: string | null;
  refId: string | null;
  provider: string | null;
  model: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
};

type WalletTransactionsResponse = {
  items: WalletTransaction[];
  nextCursor: string | null;
};

const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.apiToken) {
    redirect("/api/auth/signin");
  }

  const [
    usageResult,
    walletResult,
    projectsResult,
    brandVoicesResult
  ] = await Promise.allSettled([
    serverApiFetch<UsageResponse>("/usage/me", session.apiToken),
    serverApiFetch<WalletTransactionsResponse>("/wallet/transactions?limit=3", session.apiToken),
    serverApiFetch<{ projects: ProjectSummary[] }>("/projects", session.apiToken),
    serverApiFetch<{ brandVoices: BrandVoiceSummary[] }>("/brand-voice", session.apiToken)
  ]);

  if (usageResult.status === "rejected") {
    const err = usageResult.reason as Error & { status?: number };
    if (err.status === 401) {
      redirect("/api/auth/signin");
    }
    throw usageResult.reason;
  }

  const usage = usageResult.value;

  if (walletResult.status === "rejected") {
    const err = walletResult.reason as Error & { status?: number };
    if (err?.status === 401) {
      redirect("/api/auth/signin");
    }
  }

  if (projectsResult.status === "rejected") {
    const err = projectsResult.reason as Error & { status?: number };
    if (err?.status === 401) {
      redirect("/api/auth/signin");
    }
  }

  if (brandVoicesResult.status === "rejected") {
    const err = brandVoicesResult.reason as Error & { status?: number };
    if (err?.status === 401) {
      redirect("/api/auth/signin");
    }
  }

  const walletActivity =
    walletResult.status === "fulfilled"
      ? walletResult.value
      : { items: [], nextCursor: null };

  const projects =
    projectsResult.status === "fulfilled"
      ? projectsResult.value
      : { projects: [] };

  const brandVoices =
    brandVoicesResult.status === "fulfilled"
      ? brandVoicesResult.value
      : { brandVoices: [] };

  if (walletResult.status === "rejected") {
    console.error("Failed to load wallet transactions for dashboard", walletResult.reason);
  }
  if (projectsResult.status === "rejected") {
    console.error("Failed to load projects for dashboard", projectsResult.reason);
  }
  if (brandVoicesResult.status === "rejected") {
    console.error("Failed to load brand voices for dashboard", brandVoicesResult.reason);
  }

  const totalAllocated = usage.totalAllocatedTokens || usage.quota || 1;
  const availableTokens = usage.tokenBalance ?? usage.availableTokens ?? Math.max(totalAllocated - (usage.tokensIn + usage.tokensOut), 0);
  const tokensUsed = Math.max(totalAllocated - availableTokens, 0);
  const usagePercent = totalAllocated > 0 ? Math.min(tokensUsed / totalAllocated, 1) : 0;
  const activeProjects = projects.projects.length;
  const brandVoiceCount = brandVoices.brandVoices.length;
  const walletItems = (walletActivity.items ?? []).slice(0, 3);

  return (
    <DashboardContent
      usage={usage}
      walletItems={walletItems}
      activeProjects={activeProjects}
      brandVoiceCount={brandVoiceCount}
      tokensUsed={tokensUsed}
      availableTokens={availableTokens}
      totalAllocated={totalAllocated}
      usagePercent={usagePercent}
    />
  );
}
