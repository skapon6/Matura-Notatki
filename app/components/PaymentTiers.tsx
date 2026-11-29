// app/components/PaymentTiers.tsx
"use client";

import React, { useState } from "react";

interface PaymentTiersProps {
  paymentLoading: boolean;
  activePaymentTier: string | null;
  handlePaymentInit: (tier: "mini" | "medium" | "premium") => void;
}

export const PaymentTiers: React.FC<PaymentTiersProps> = ({
  paymentLoading,
  activePaymentTier,
  handlePaymentInit,
}) => {
  const [isConsentChecked, setIsConsentChecked] = useState(false);

  const plans = [
    {
      id: "mini" as const,
      name: "Mini",
      period: "1 miesiąc",
      price: "29 zł",
      tokens: "5 tokenów do rozprawek i ustnej",
      days: "Dostęp na 30 dni",
      desc: "Podstawowy pakiet do szybkiej powtórki.",
    },
    {
      id: "medium" as const,
      name: "Medium",
      period: "3 miesiące",
      price: "59 zł",
      tokens: "10 tokenów do rozprawek i ustnej",
      days: "Dostęp na 90 dni",
      desc: "Dla systematycznej nauki przed maturą.",
      popular: true,
    },
    {
      id: "premium" as const,
      name: "Premium",
      period: "Na rok",
      price: "89 zł",
      tokens: "15 tokenów do rozprawek i ustnej",
      days: "Dostęp na 365 dni",
      desc: "Pełny zestaw roczny na cały okres przygotowań.",
    },
  ];

  return (
    <div className="flex flex-col w-full mt-5">
      {/* Zgoda UOKiK */}
      <div className="flex items-start gap-3 bg-[var(--surface-2)]/75 border border-[var(--border)]/60 p-4 rounded-[16px] w-full mb-5 text-left select-none">
        <input
          type="checkbox"
          id="uokikConsent"
          checked={isConsentChecked}
          onChange={(e) => setIsConsentChecked(e.target.checked)}
          className="w-4 h-4 rounded cursor-pointer accent-[var(--accent)] mt-0.5 shrink-0"
        />
        <label htmlFor="uokikConsent" className="text-[13px] text-[var(--text-muted)] cursor-pointer select-none leading-[1.6]">
          Wyrażam zgodę na natychmiastowe rozpoczęcie świadczenia usługi cyfrowej (dostarczenie tokenów i aktywacja konta) i przyjmuję do wiadomości, że z chwilą ich aktywacji tracę prawo do odstąpienia od umowy zgodnie z art. 38 pkt 13 ustawy o prawach konsumenta.
        </label>
      </div>

      {/* Siatka pakietów */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full text-left">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`p-5 rounded-[20px] flex flex-col justify-between transition-all duration-300 ${
              plan.popular
                ? "bg-[var(--surface-2)] border border-[var(--accent)]/50 shadow-md"
                : "bg-[var(--surface-2)]/55 border border-[var(--border)]/55 hover:bg-[var(--surface-2)]/80"
            }`}
          >
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text)]">{plan.name}</span>
                {plan.popular ? (
                  <span className="text-[13px] font-medium text-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-0.5 rounded-full">
                    Polecany
                  </span>
                ) : (
                  <span className="text-[13px] text-[var(--text-muted)]">{plan.period}</span>
                )}
              </div>

              <div className="flex items-baseline gap-2 mt-2.5 mb-2">
                <span className="text-3xl font-serif font-medium text-[var(--text)]">{plan.price}</span>
                {plan.popular && (
                  <span className="text-[13px] text-[var(--text-muted)]">/ {plan.period}</span>
                )}
              </div>

              <p className="text-[13px] text-[var(--text-muted)] mb-4 leading-[1.65]">{plan.desc}</p>

              <ul className="text-[13px] text-[var(--text)]/90 space-y-2 mb-6 border-t border-[var(--border)]/50 pt-4">
                <li>Pełna baza wiedzy i notatek</li>
                <li>{plan.tokens}</li>
                <li>{plan.days}</li>
              </ul>
            </div>

            <button
              onClick={() => handlePaymentInit(plan.id)}
              disabled={paymentLoading || !isConsentChecked}
              className={`w-full py-2.5 rounded-[14px] text-[13px] font-semibold transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                plan.popular
                  ? "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)]"
                  : "bg-[var(--surface)] hover:bg-[var(--border)]/60 text-[var(--text)]"
              } disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {paymentLoading && activePaymentTier === plan.id
                ? "Przetwarzanie..."
                : !isConsentChecked
                  ? "Zaznacz zgodę powyżej"
                  : `Wybierz ${plan.name}`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
