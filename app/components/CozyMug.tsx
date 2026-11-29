// app/components/CozyMug.tsx
"use client";

import React, { useState } from "react";
import { playSound } from "../lib/sounds";

interface CozyMugProps {
  currentTheme: any;
}

export function CozyMug({}: CozyMugProps) {
  const [isSipping, setIsSipping] = useState(false);

  const handleSip = () => {
    if (isSipping) return;

    try {
      playSound("click");
    } catch (e) {}

    setIsSipping(true);
    setTimeout(() => {
      setIsSipping(false);
    }, 2000);
  };

  return (
    <button
      type="button"
      onClick={handleSip}
      className={`cozy-card cozy-card-interactive w-full p-5 rounded-[18px] select-none flex items-center gap-4 cursor-pointer group text-left active:scale-[0.98] ${
        isSipping ? "steam-intense" : ""
      }`}
    >
      {/* Kubek z 3 falującymi pasmami pary */}
      <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
        <svg
          className="w-11 h-11 text-[var(--accent)] transition-transform duration-300 group-hover:-translate-y-0.5"
          viewBox="0 0 38 38"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M11 11 C 9.5 8, 12.5 6, 11 3" className="steam-wisp-1" />
          <path d="M16 10.5 C 17.5 7.5, 14.5 5.5, 16 2.5" className="steam-wisp-2" />
          <path d="M21 11 C 19.5 8, 22.5 6, 21 3" className="steam-wisp-3" />
          <path d="M7 15 H24 V24 C24 27.5 21.5 30 18 30 H13 C9.5 30 7 27.5 7 24 V15 Z" />
          <path d="M24 17.5 H26.8 C28.5 17.5 30 18.8 30 20.7 C30 22.6 28.5 24 26.8 24 H24" />
          <path d="M5 33 H26" strokeOpacity="0.45" />
        </svg>
      </div>

      <div className="min-w-0">
        {isSipping ? (
          <p className="text-sm font-serif italic text-[var(--accent)] leading-relaxed">
            Mmm, ciepła herbata ☕
          </p>
        ) : (
          <>
            <p className="text-sm font-medium text-[var(--text)]">Chwila przerwy</p>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5 leading-snug">
              Kliknij kubek, by zrobić łyk herbaty
            </p>
          </>
        )}
      </div>
    </button>
  );
}
