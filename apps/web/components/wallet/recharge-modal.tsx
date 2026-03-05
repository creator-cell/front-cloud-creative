"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X, CheckCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// ── Types ──────────────────────────────────────────────────────────────────────

type TokenPackage = {
  id: string;
  label: string;
  tokens: number;
  amount: number;
  amountDisplay: string;
  currency: string;
};

type PaymentsConfig = {
  clientId: string;
  packages: TokenPackage[];
};

type OrderResponse = {
  ok: boolean;
  orderId: string;
  approveUrl: string;
  amount: number;
  currency: string;
  paymentId: string;
};

type CaptureResponse = {
  ok: boolean;
  orderId: string;
  captureId: string;
  tokens: number;
  status: "succeeded";
};

type Currency = "usd" | "sar";

// ── PayPal global type (minimal) ───────────────────────────────────────────────

declare global {
  interface Window {
    paypal?: {
      Buttons: (opts: {
        createOrder: () => string | Promise<string>;
        onApprove: (data: { orderID: string }) => Promise<void>;
        onCancel: () => void;
        onError: (err: unknown) => void;
      }) => { render: (selector: string) => void; isEligible: () => boolean };
    };
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatTokens(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return String(n);
}

async function loadPaypalScript(clientId: string, currency: Currency): Promise<void> {
  // Remove any existing PayPal script to reload with new currency
  const existing = document.querySelector<HTMLScriptElement>("script[data-paypal-sdk]");
  if (existing) {
    existing.remove();
    delete window.paypal;
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://www.paypal.com/sdk/js?client-id=${clientId}&currency=${currency.toUpperCase()}&intent=capture`;
    script.setAttribute("data-paypal-sdk", "true");
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load PayPal SDK"));
    document.head.appendChild(script);
  });
}

// ── Component ──────────────────────────────────────────────────────────────────

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export const RechargeModal = ({ open, onClose, onSuccess }: Props) => {
  const [currency, setCurrency] = useState<Currency>("usd");
  const [config, setConfig] = useState<PaymentsConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  const [selectedPackage, setSelectedPackage] = useState<TokenPackage | null>(null);
  const [paypalReady, setPaypalReady] = useState(false);
  const [paypalLoading, setPaypalLoading] = useState(false);
  const [orderPending, setOrderPending] = useState(false);

  const paypalContainerRef = useRef<HTMLDivElement>(null);
  const prevCurrencyRef = useRef<Currency | null>(null);
  const prevClientIdRef = useRef<string | null>(null);

  // ── Fetch config ─────────────────────────────────────────────────────────────
  const fetchConfig = useCallback(async (cur: Currency) => {
    setConfigLoading(true);
    setConfigError(null);
    setPaypalReady(false);
    setSelectedPackage(null);
    try {
      const res = await fetch(`/api/creative/payments/config?currency=${cur}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Failed to load payment config");
      }
      const data = (await res.json()) as PaymentsConfig;
      setConfig(data);
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : "Failed to load payment config");
    } finally {
      setConfigLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchConfig(currency);
    }
  }, [open, fetchConfig, currency]);

  // ── Load PayPal SDK when config changes ───────────────────────────────────────
  useEffect(() => {
    if (!config?.clientId || !open) return;

    const currencyChanged = prevCurrencyRef.current !== currency;
    const clientChanged = prevClientIdRef.current !== config.clientId;

    if (!currencyChanged && !clientChanged && window.paypal) {
      setPaypalReady(true);
      return;
    }

    prevCurrencyRef.current = currency;
    prevClientIdRef.current = config.clientId;

    setPaypalLoading(true);
    setPaypalReady(false);

    loadPaypalScript(config.clientId, currency)
      .then(() => {
        setPaypalReady(true);
      })
      .catch(() => {
        setConfigError("Failed to load PayPal. Please refresh and try again.");
      })
      .finally(() => {
        setPaypalLoading(false);
      });
  }, [config?.clientId, currency, open]);

  // ── Render PayPal buttons when package is selected and SDK is ready ─────────
  useEffect(() => {
    if (!paypalReady || !selectedPackage || !window.paypal || !paypalContainerRef.current) return;

    // Clear previous buttons
    paypalContainerRef.current.innerHTML = "";

    const pkg = selectedPackage;

    const buttons = window.paypal.Buttons({
      createOrder: async () => {
        setOrderPending(true);
        try {
          const res = await fetch("/api/creative/payments/order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tokens: pkg.tokens,
              currency,
              returnUrl: `${window.location.origin}/wallet?payment=success`,
              cancelUrl: `${window.location.origin}/wallet?payment=cancel`,
            }),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error ?? "Failed to create order");
          }
          const data = (await res.json()) as OrderResponse;
          return data.orderId;
        } finally {
          setOrderPending(false);
        }
      },
      onApprove: async (data) => {
        try {
          const res = await fetch("/api/creative/payments/capture", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: data.orderID }),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error ?? "Capture failed");
          }
          const capture = (await res.json()) as CaptureResponse;
          if (capture.ok) {
            toast.success(`${capture.tokens.toLocaleString()} tokens added to your wallet!`);
            onSuccess();
            onClose();
          }
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Payment failed. Please try again.");
        }
      },
      onCancel: () => {
        toast.info("Payment cancelled.");
      },
      onError: () => {
        toast.error("Payment failed. Please try again.");
      },
    });

    if (buttons.isEligible()) {
      buttons.render("#paypal-button-container");
    }
  }, [paypalReady, selectedPackage, currency, onSuccess, onClose]);

  // ── Reset on close ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) {
      setSelectedPackage(null);
      setPaypalReady(false);
      setOrderPending(false);
      setConfigError(null);
    }
  }, [open]);

  if (!open) return null;

  const packages = config?.packages ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recharge Tokens</h2>
            <p className="text-xs text-slate-500">Choose a package and pay securely via PayPal</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Currency switcher */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Currency:</span>
            {(["usd", "sar"] as Currency[]).map((cur) => (
              <button
                key={cur}
                onClick={() => setCurrency(cur)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  currency === cur
                    ? "bg-sky-500 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cur.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Config loading / error */}
          {configLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
            </div>
          )}
          {configError && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-600">{configError}</p>
          )}

          {/* PayPal SDK loading */}
          {!configLoading && !configError && config && paypalLoading && (
            <div className="flex items-center gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading PayPal...
            </div>
          )}

          {/* Package cards */}
          {!configLoading && !configError && packages.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {packages.map((pkg) => {
                const isSelected = selectedPackage?.id === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    onClick={() => setSelectedPackage(pkg)}
                    className={`relative flex flex-col rounded-xl border-2 p-3 text-left transition ${
                      isSelected
                        ? "border-sky-500 bg-sky-50"
                        : "border-slate-200 bg-white hover:border-sky-200 hover:bg-slate-50"
                    }`}
                  >
                    {isSelected && (
                      <CheckCircle className="absolute right-2 top-2 h-4 w-4 text-sky-500" />
                    )}
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {pkg.label}
                    </span>
                    <span className="mt-1 text-xl font-bold text-slate-900">
                      {formatTokens(pkg.tokens)}
                      <span className="ml-1 text-xs font-normal text-slate-400">tokens</span>
                    </span>
                    <span className="mt-1 text-sm font-semibold text-sky-600">
                      {pkg.amountDisplay}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* PayPal button container */}
          {selectedPackage && paypalReady && (
            <div className="mt-2">
              {orderPending && (
                <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Creating order...
                </div>
              )}
              <div id="paypal-button-container" ref={paypalContainerRef} />
            </div>
          )}

          {selectedPackage && !paypalReady && !paypalLoading && !configError && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-600">
              PayPal is not available. Please refresh the page and try again.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
