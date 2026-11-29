// components/TokenRechargeModal.tsx
"use client";

import React, { useState } from "react";
import { ThemeClasses } from "../lib/theme";
import { playSound } from "../lib/sounds";

interface TokenRechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeClasses;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
}

export const TokenRechargeModal: React.FC<TokenRechargeModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  triggerNotification,
}) => {
  const [loadingPack, setLoadingPack] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleRechargeInit = async (packSize: number) => {
    playSound("click");
    setLoadingPack(packSize);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "tokens", pack: packSize }),
      });
      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        playSound("error");
        triggerNotification(
          "Wystąpił błąd podczas generowania płatności: " + (data.error || "Brak linku"),
          "error"
        );
      }
    } catch (err) {
      console.error(err);
      playSound("error");
      triggerNotification("Błąd połączenia z serwerem płatności.", "error");
    } finally {
      setLoadingPack(null);
    }
  };

  const packages = [
    { 
      size: 5, 
      price: "10 zł", 
      desc: "Szybki rozruch. Wystarczy na 5 ocen rozprawek lub pełną symulację ustnej z dopytywaniem komisji." 
    },
    { 
      size: 10, 
      price: "15 zł", 
      desc: "Złoty środek dla systematycznych. Ćwicz pisanie i trenuj mowę na żywo przed wirtualną komisją bez stresu. Najpopularniejszy!", 
      popular: true 
    },
    { 
      size: 20, 
      price: "25 zł", 
      desc: "Maturalny pewniak. Generuj wzory, pisz rozprawki i symuluj egzaminy bez ograniczeń. Najlepszy stosunek ceny do wiedzy!" 
    },
  ];

  return (
    <div
      className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Doładuj Tokeny AI"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div className="cozy-card relative w-full max-w-lg sm:max-w-xl rounded-[24px] flex flex-col p-6 sm:p-7 max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between pb-4 border-b border-[var(--border)]/60 mb-5 gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl font-serif font-medium text-[var(--text)] truncate">
              Doładuj Tokeny AI
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
              Wybierz paczkę kredytów do ocen CKE i symulatora ustnego
            </p>
          </div>
          <button
            onClick={() => {
              playSound("click");
              onClose();
            }}
            aria-label="Zamknij"
            className="p-2 rounded-full hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors shrink-0 cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Pakiety */}
        <div className="flex flex-col gap-3.5 overflow-y-auto scroll-region pr-1">
          {packages.map((pack) => (
            <div
              key={pack.size}
              className={`p-5 rounded-[18px] border transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative ${
                pack.popular
                  ? "border-[var(--accent)]/55 bg-[var(--accent-soft)]"
                  : "border-[var(--border)]/60 bg-[var(--surface-2)]/70 hover:bg-[var(--surface-2)]"
              }`}
            >
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-base font-serif font-medium text-[var(--text)]">
                    Pakiet {pack.size} tokenów
                  </h3>
                  {pack.popular && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent)] text-[var(--bg)] text-[13px] font-semibold">
                      Polecany
                    </span>
                  )}
                </div>
                <p className="text-[13px] text-[var(--text-muted)] leading-[1.6]">
                  {pack.desc}
                </p>
              </div>

              <button
                onClick={() => handleRechargeInit(pack.size)}
                disabled={loadingPack !== null}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-full text-[13px] font-semibold transition-all duration-200 text-center whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] ${
                  pack.popular
                    ? "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] shadow-sm"
                    : "bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 text-[var(--text)]"
                } disabled:opacity-50`}
              >
                {loadingPack === pack.size ? "Przekierowanie..." : `Kup za ${pack.price}`}
              </button>
            </div>
          ))}
        </div>

        {/* Footer info */}
        <p className="text-center text-[13px] text-[var(--text-muted)] mt-5 pt-4 border-t border-[var(--border)]/50 shrink-0">
          Bezpieczna płatność BLIK lub kartą przez Stripe · Kredyty nie wygasają
        </p>
      </div>
    </div>
  );
};