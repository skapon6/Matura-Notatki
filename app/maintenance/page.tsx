// app/maintenance/page.tsx
"use client";

import React from "react";

export default function MaintenancePage() {
  return (
    <div className="relative min-h-dvh bg-[var(--bg)] text-[var(--text)] flex flex-col items-center justify-center p-6 text-center select-none overflow-x-clip">
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="relative z-10 flex flex-col items-center">
        {/* Ilustracja kubka z unoszącą się parą */}
        <div className="relative w-32 h-32 flex flex-col items-center justify-end mb-7">
          <div className="absolute top-0 inset-x-0 h-12 flex justify-center gap-2">
            <svg className="w-2.5 h-10 text-[var(--text-muted)]/45 steam-wisp-1" fill="none" viewBox="0 0 10 30">
              <path d="M5 30 C 1 20, 9 10, 5 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <svg className="w-2.5 h-10 text-[var(--text-muted)]/55 steam-wisp-2" fill="none" viewBox="0 0 10 30">
              <path d="M5 30 C 9 20, 1 10, 5 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <svg className="w-2.5 h-10 text-[var(--text-muted)]/40 steam-wisp-3" fill="none" viewBox="0 0 10 30">
              <path d="M5 30 C 2 22, 8 8, 5 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>

          <svg className="w-24 h-20 text-[var(--accent)] drop-shadow-[0_8px_20px_rgba(10,7,5,0.5)]" viewBox="0 0 24 16" fill="currentColor" aria-hidden="true">
            <path d="M18 4 C 21 4, 21 10, 18 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M3 2 L 17 2 L 15 13 C 14 15, 6 15, 5 13 Z" />
          </svg>

          <div className="w-20 h-1.5 bg-[var(--surface-2)] rounded-full border border-[var(--border)] mt-1.5" />
        </div>

        <div className="max-w-md space-y-3">
          <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[var(--text)] tracking-tight">
            Parzymy świeżą herbatę...
          </h1>
          <p className="text-sm text-[var(--text-muted)] leading-[1.65]">
            Trwa krótka przerwa techniczna. Wgrywamy właśnie nowe notatki maturalne i ulepszamy platformę.
          </p>
          <p className="font-hand text-2xl text-[var(--accent)] pt-2">
            Wrócimy za kilkanaście minut. Dziękujemy za cierpliwość!
          </p>
        </div>
      </div>
    </div>
  );
}