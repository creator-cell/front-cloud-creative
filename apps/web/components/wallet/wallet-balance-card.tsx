"use client";

import { useCallback, useEffect, useState } from "react";
import { Coins, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export type WalletBalance = {
  tokenBalance: number;
  holdAmount: number;
  available: number;
  currency: string;
};

function formatTokens(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return String(n);
}

type Props = {
  onRecharge: () => void;
  refreshKey?: number;
};

export const WalletBalanceCard = ({ onRecharge, refreshKey = 0 }: Props) => {
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBalance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/creative/wallet");
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to load wallet balance");
      }
      const data = (await res.json()) as WalletBalance;
      setBalance(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load wallet balance");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance, refreshKey]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <Coins className="h-4 w-4 text-sky-500" />
          Token Wallet
        </CardTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={fetchBalance}
          disabled={loading}
          aria-label="Refresh balance"
          className="h-7 w-7 text-slate-400 hover:text-slate-600"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>
      <CardContent>
        {error && (
          <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>
        )}

        {loading && !balance ? (
          <div className="space-y-3">
            <div className="h-10 animate-pulse rounded-md bg-slate-100" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-14 animate-pulse rounded-md bg-slate-100" />
              <div className="h-14 animate-pulse rounded-md bg-slate-100" />
            </div>
          </div>
        ) : balance ? (
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Available Tokens</p>
              <p className="mt-0.5 text-4xl font-bold tabular-nums text-slate-900">
                {balance.available.toLocaleString()}
                <span className="ml-2 text-base font-normal text-slate-400">
                  ({formatTokens(balance.available)})
                </span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">Total Balance</p>
                <p className="mt-0.5 text-lg font-semibold text-slate-800">
                  {balance.tokenBalance.toLocaleString()}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2">
                <p className="text-xs text-amber-600">On Hold</p>
                <p className="mt-0.5 text-lg font-semibold text-amber-700">
                  {balance.holdAmount.toLocaleString()}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              Currency: {balance.currency.toUpperCase()}
            </p>
          </div>
        ) : null}

        <Button onClick={onRecharge} className="mt-4 w-full" disabled={loading}>
          Recharge Tokens
        </Button>
      </CardContent>
    </Card>
  );
};
