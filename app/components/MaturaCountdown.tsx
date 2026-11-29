"use client";

import React, { useState, useEffect } from "react";
import { playSound } from "../lib/sounds";

interface MaturaCountdownProps {
  currentTheme: any;
}

export function MaturaCountdown({}: MaturaCountdownProps) {
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const saved = localStorage.getItem("matura_countdown_collapsed");
    if (saved === "true") {
      setIsCollapsed(true);
    }
  }, []);

  const handleToggle = () => {
    try {
      playSound("click");
    } catch (e) {
      console.warn("playSound failed:", e);
    }
    const newValue = !isCollapsed;
    setIsCollapsed(newValue);
    localStorage.setItem("matura_countdown_collapsed", String(newValue));
  };

  useEffect(() => {
    const targetDate = new Date("2027-05-04T09:00:00").getTime();

    const updateTimer = () => {
      const now = new Date().getTime();
      const difference = targetDate - now;

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        const d = Math.floor(difference / (1000 * 60 * 60 * 24));
        const h = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const m = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const s = Math.floor((difference % (1000 * 60)) / 1000);
        setTimeLeft({ days: d, hours: h, minutes: m, seconds: s });
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, []);

  const tiles = [
    { value: timeLeft.days, label: "dni", tilt: "-rotate-[0.6deg]" },
    { value: String(timeLeft.hours).padStart(2, "0"), label: "godz", tilt: "rotate-[0.4deg]" },
    { value: String(timeLeft.minutes).padStart(2, "0"), label: "min", tilt: "-rotate-[0.35deg]" },
    { value: String(timeLeft.seconds).padStart(2, "0"), label: "sek", tilt: "rotate-[0.5deg]", accent: true },
  ];

  return (
    <div className="cozy-card cozy-card-interactive p-5 rounded-[22px]">
      <div className="flex items-center justify-between select-none">
        <h3 className="text-[13px] font-medium text-[var(--text-muted)]">
          Do matury
        </h3>

        <button
          onClick={handleToggle}
          className="text-[13px] text-[var(--text-muted)] hover:text-[var(--accent)] active:scale-[0.98] transition-colors duration-200 cursor-pointer"
        >
          {isCollapsed ? "Pokaż" : "Ukryj"}
        </button>
      </div>

      {!isCollapsed && (
        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {tiles.map((item) => (
            <div
              key={item.label}
              className={`flip-tile py-2.5 px-1 ${item.tilt} transition-transform duration-300`}
            >
              <span
                className={`block text-xl font-serif font-medium tabular-nums leading-tight ${
                  item.accent ? "text-[var(--accent)] countdown-seconds-tick" : "text-[var(--text)]"
                }`}
              >
                {item.value}
              </span>
              <span className="text-[13px] text-[var(--text-muted)] mt-1 block">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
