"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

type PaymentRecord = {
  _id: string;
  paypalOrderId: string;
  paypalCaptureId: string;
  amount: number;
  currency: string;
  tokens: number;
  status: "pending" | "succeeded" | "failed" | "canceled";
  createdAt: string;
};

type HistoryResponse = {
  ok: boolean;
  payments: PaymentRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

const STATUS_STYLES: Record<PaymentRecord["status"], string> = {
  succeeded: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  pending: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
  failed: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
  canceled: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200",
};

function formatAmount(amount: number, currency: string): string {
  const symbol = currency.toLowerCase() === "sar" ? "SAR " : "$";
  return `${symbol}${(amount / 100).toFixed(2)}`;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return String(n);
}

const SkeletonRow = () => (
  <tr>
    {[...Array(4)].map((_, i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-4 animate-pulse rounded bg-slate-100" />
      </td>
    ))}
  </tr>
);

type Props = {
  refreshKey?: number;
};

export const PaypalPaymentHistory = ({ refreshKey = 0 }: Props) => {
  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/creative/payments/history?page=${targetPage}&limit=10`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to load payment history");
      }
      const data = (await res.json()) as HistoryResponse;
      setRecords(data.payments ?? []);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load payment history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory(page);
  }, [fetchHistory, page, refreshKey]);

  const goToPrev = () => {
    if (page > 1) setPage((p) => p - 1);
  };

  const goToNext = () => {
    if (page < pagination.totalPages) setPage((p) => p + 1);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-4">
        <h2 className="text-base font-semibold text-slate-900">Payment History</h2>
        <p className="text-xs text-slate-500">PayPal token purchases</p>
      </div>

      {error && (
        <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-600">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tokens
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Amount
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">
                  No payment history yet.
                </td>
              </tr>
            ) : (
              records.map((record) => (
                <tr key={record._id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    <span className="block text-sm text-slate-900">
                      {new Date(record.createdAt).toLocaleDateString()}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(record.createdAt).toLocaleTimeString()}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    +{record.tokens.toLocaleString()}
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      ({formatTokens(record.tokens)})
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                    {formatAmount(record.amount, record.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[record.status]}`}
                    >
                      {record.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!loading && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
          <span>
            Page {pagination.page} of {pagination.totalPages} &mdash; {pagination.total} total
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="icon"
              onClick={goToPrev}
              disabled={page <= 1}
              className="h-7 w-7"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={goToNext}
              disabled={page >= pagination.totalPages}
              className="h-7 w-7"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
