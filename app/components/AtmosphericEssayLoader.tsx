// app/components/AtmosphericEssayLoader.tsx
"use client";

import React, { useState, useEffect } from "react";

export function AtmosphericEssayLoader() {
  const [step, setStep] = useState(0);

  const loadingSteps = [
    "Zaparzanie świeżej herbaty i uruchamianie analizy...",
    "Egzaminator CKE otwiera Twoje wypracowanie...",
    "Analizowanie bogactwa leksykalnego i struktur składniowych...",
    "Weryfikacja tekstu pod kątem błędów rzeczowych i kardynalnych...",
    "Przygotowywanie sprawiedliwej i pomocnej informacji zwrotnej...",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setStep((prev) => (prev + 1) % loadingSteps.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [loadingSteps.length]);

  return (
    <div className="flex flex-col items-center justify-center p-8 min-h-[380px] relative select-none">
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes float-book {
              0%, 100% { transform: translateY(0px) rotate(0deg); }
              50% { transform: translateY(-8px) rotate(1deg); }
            }
            @keyframes spin-slow {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
            @keyframes spin-reverse-slow {
              0% { transform: rotate(360deg); }
              100% { transform: rotate(0deg); }
            }
            .animate-float-book { animation: float-book 4s ease-in-out infinite; }
            .animate-spin-slow { animation: spin-slow 22s linear infinite; }
            .animate-spin-reverse-slow { animation: spin-reverse-slow 26s linear infinite; }
          `,
        }}
      />

      <div className="relative w-36 h-36 flex items-center justify-center mb-7">
        <div className="absolute inset-4 bg-[var(--accent)]/12 rounded-full blur-3xl" />
        <div className="absolute inset-0 rounded-full border border-dashed border-[var(--accent)]/25 animate-spin-slow" />
        <div className="absolute inset-3 rounded-full border border-dotted border-[var(--text-muted)]/25 animate-spin-reverse-slow" />

        <div className="absolute z-10 animate-float-book flex items-center justify-center text-[var(--accent)]">
          <svg
            className="w-16 h-20 drop-shadow-[0_0_16px_rgba(224,164,88,0.28)]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
            />
            <path
              strokeLinecap="round"
              d="M5 8h4M5 11h3M5 14h4M15 8h4M16 11h3M15 14h3"
              strokeWidth="1"
              strokeOpacity="0.55"
            />
          </svg>
        </div>
      </div>

      <div className="text-center max-w-sm z-10">
        <p className="text-base font-serif font-medium text-[var(--text)] mb-2">
          Trwa analiza wypracowania...
        </p>
        <p className="text-[13px] text-[var(--text-muted)] min-h-[38px] leading-[1.65] transition-all duration-500">
          {loadingSteps[step]}
        </p>
      </div>
    </div>
  );
}
