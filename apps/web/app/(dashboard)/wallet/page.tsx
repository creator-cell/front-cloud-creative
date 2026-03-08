import { redirect } from "next/navigation";
import { auth } from "@/lib/session";
import { serverApiFetch } from "@/lib/server-api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UsageMeter } from "@/components/usage-meter";
import { WalletTransactionsTable } from "@/components/wallet/wallet-transactions-table";
import { WalletPaymentsSection } from "@/components/wallet/wallet-payments-section";

interface UsageSummary {
  monthKey: string;
  tokensIn: number;
  tokensOut: number;
  quota: number;
  softWarned: boolean;
  availableTokens: number;
  tokenBalance?: number;
  totalAllocatedTokens: number;
}

interface WalletTransactionsResponse {
  items: Array<{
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
  }>;
  nextCursor: string | null;
}

type SearchParams = Record<string, string | string[] | undefined>;

export default async function WalletPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await auth();
  if (!session?.apiToken) {
    redirect("/api/auth/signin");
  }

  const paymentStatus =
    typeof searchParams.payment === "string" ? searchParams.payment : null;

  const [usage, transactions] = await Promise.all([
    serverApiFetch<UsageSummary>("/usage/me", session.apiToken),
    serverApiFetch<WalletTransactionsResponse>("/wallet/transactions?limit=25", session.apiToken),
  ]);

  const tokensUsed = (usage.tokensIn ?? 0) + (usage.tokensOut ?? 0);
  const availableTokens = usage.tokenBalance ?? usage.availableTokens ?? 0;
  const totalAllocated = availableTokens + tokensUsed || usage.totalAllocatedTokens || usage.quota || 1;

  return (
    <div className="space-y-6">
      {/* Payment status banners */}
      {paymentStatus === "success" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          Payment successful! Your tokens have been added to your wallet.
        </div>
      )}
      {paymentStatus === "cancel" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
          Payment cancelled. No charges were made.
        </div>
      )}

      {/* PayPal Wallet Balance + Payment History */}
      <WalletPaymentsSection paymentStatus={paymentStatus} />

      {/* Existing usage-based wallet section */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <UsageMeter
            tokensIn={usage.tokensIn}
            tokensOut={usage.tokensOut}
            quota={totalAllocated}
            warnings={usage.softWarned ? ["Approaching limit"] : []}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Available Tokens</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {availableTokens.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Tokens Used</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {tokensUsed.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Total Allotted</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">
                {totalAllocated.toLocaleString()}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <WalletTransactionsTable
        initialItems={transactions.items ?? []}
        initialCursor={transactions.nextCursor ?? null}
      />
    </div>
  );
}
