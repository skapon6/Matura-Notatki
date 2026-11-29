"use client";

import React, { useEffect, useState } from "react";

export function ScrollToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollUp = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollUp}
      aria-label="Wróć na górę strony"
      title="Wróć na górę"
      className={`cozy-glass fixed bottom-6 left-6 z-40 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] font-medium text-[var(--text)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40 active:scale-[0.96] transition-[opacity,transform,color,border-color] duration-300 cursor-pointer ${
        visible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-3 pointer-events-none"
      }`}
    >
      <svg
        className="w-3.5 h-3.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
      </svg>
      <span className="hidden sm:inline">Góra</span>
    </button>
  );
}
