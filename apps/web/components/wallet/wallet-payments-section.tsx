"use client";

import { useEffect, useState } from "react";
import { WalletBalanceCard } from "./wallet-balance-card";
import { PaypalPaymentHistory } from "./paypal-payment-history";
import { RechargeModal } from "./recharge-modal";

type Props = {
  paymentStatus: string | null;
};

export const WalletPaymentsSection = ({ paymentStatus }: Props) => {
  const [modalOpen, setModalOpen] = useState(false);
  // Incrementing this triggers child components to re-fetch
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey((k) => k + 1);

  // If the user returned from PayPal via returnUrl, refresh data automatically
  useEffect(() => {
    if (paymentStatus === "success") {
      refresh();
    }
  }, [paymentStatus]);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <WalletBalanceCard
            onRecharge={() => setModalOpen(true)}
            refreshKey={refreshKey}
          />
        </div>
        <div className="lg:col-span-2">
          <PaypalPaymentHistory refreshKey={refreshKey} />
        </div>
      </div>

      <RechargeModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={refresh}
      />
    </>
  );
};
