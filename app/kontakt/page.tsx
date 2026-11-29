// app/kontakt/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { getThemeClasses, CozyTheme } from "../lib/theme";
import { playSound } from "../lib/sounds";
import { CozyNotification } from "../components/CozyNotification";

export default function KontaktPage() {
  // 1. Lokalne zarządzanie motywem
  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");

  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCozyTheme(savedTheme);
    }
  }, []);

  const currentTheme = getThemeClasses(cozyTheme);

  // 2. Stany formularza kontaktowego
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);

  // System przytulnych powiadomień
  const [cozyNotification, setCozyNotification] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const triggerNotification = (message: string, type: "success" | "error" | "info" = "info") => {
    setCozyNotification({ message, type });
    if (type === "success") playSound("success");
    else if (type === "error") playSound("error");
    else playSound("click");

    setTimeout(() => setCozyNotification(null), 6000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSuccess(false);
    playSound("click");

    try {
      // Wywołujemy endpoint API Resend
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, subject, message }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setSuccess(true);
        triggerNotification("Dziękujemy! Twoja wiadomość dotarła do kącika ✉️", "success");
        
        // Czyścimy pola formularza po udanym wysłaniu
        setEmail("");
        setSubject("");
        setMessage("");
      } else {
        triggerNotification(data.error || "Nie udało się wysłać wiadomości. Spróbuj ponownie.", "error");
      }
    } catch (err) {
      console.error("Błąd sieciowy podczas wysyłania:", err);
      triggerNotification("Błąd połączenia z serwerem pocztowym.", "error");
    } finally {
      setSending(false);
    }
  };

  const inputClass =
    "w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[14px] py-2.5 px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/65 focus:outline-none focus:border-[var(--accent)] transition-colors duration-200 disabled:opacity-50";

  return (
    <div
      data-theme={cozyTheme}
      className="relative min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--text)] font-sans p-4 sm:p-8 items-center overflow-x-clip"
    >
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="cozy-card relative z-10 max-w-4xl w-full rounded-[24px] p-6 sm:p-10 mt-6 mb-10 flex flex-col gap-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[var(--border)]/60 pb-5 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[var(--text)]">
              Kontakt z nami
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] mt-1">
              Masz pytania lub sugestie? Napisz bezpośrednio do kącika.
            </p>
          </div>
          <Link
            href="/"
            onClick={() => playSound("click")}
            className="self-start sm:self-center text-[13px] px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--border)]/70 text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--accent)]/40 transition-colors"
          >
            ← Wróć do kącika
          </Link>
        </div>

        {/* Dwukolumnowy układ */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
          {/* Lewa kolumna: Formularz */}
          <div className="md:col-span-7 flex flex-col gap-4">
            <h2 className="text-lg font-serif font-medium text-[var(--text)]">
              Napisz wiadomość
            </h2>

            {success && (
              <div className="p-4 rounded-[16px] bg-[var(--accent-2-soft)] border border-[var(--accent-2)]/40 text-[var(--accent-2)] text-[13px] leading-[1.6]">
                <strong>Wiadomość wysłana.</strong> Dziękujemy za kontakt — odpowiemy najszybciej jak to możliwe.
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-[var(--text-muted)]">Twój adres e-mail</label>
                <input
                  type="email"
                  placeholder="np. uczen@szkola.pl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={sending}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-[var(--text-muted)]">Temat wiadomości</label>
                <input
                  type="text"
                  placeholder="np. Pytanie o pakiet Medium lub sugestia do notatki"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                  disabled={sending}
                  className={inputClass}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium text-[var(--text-muted)]">Treść wiadomości</label>
                <textarea
                  placeholder="Wpisz tutaj treść swojej wiadomości..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  disabled={sending}
                  rows={6}
                  className={`${inputClass} rounded-[16px] leading-[1.65]`}
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="w-full py-3 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                {sending ? "Wysyłanie wiadomości..." : "Wyślij wiadomość"}
              </button>
            </form>
          </div>

          {/* Prawa kolumna: Dane kontaktowe + Social Media */}
          <div className="md:col-span-5 flex flex-col gap-6 justify-between border-t md:border-t-0 md:border-l border-[var(--border)]/50 pt-6 md:pt-0 md:pl-8">
            <div className="flex flex-col gap-2.5">
              <h3 className="text-[13px] font-medium text-[var(--text-muted)]">Bezpośredni kontakt</h3>
              <div className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 flex flex-col gap-1">
                <span className="text-[13px] text-[var(--text-muted)]">Oficjalny adres e-mail</span>
                <a
                  href="mailto:kontakt@wiedzaszytanamiare.pl"
                  onClick={() => playSound("click")}
                  className="text-sm font-medium text-[var(--accent)] hover:underline break-all"
                >
                  kontakt@wiedzaszytanamiare.pl
                </a>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <h3 className="text-[13px] font-medium text-[var(--text-muted)]">Media społecznościowe</h3>
              <div className="flex flex-col gap-2.5">
                <a
                  href="https://www.tiktok.com/@wiedzaszytanamiare"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playSound("click")}
                  className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 hover:border-[var(--accent)]/40 transition-colors flex items-center justify-between group"
                >
                  <div>
                    <span className="block text-sm font-medium text-[var(--text)] group-hover:text-[var(--accent)] transition-colors">
                      TikTok
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">@wiedzaszytanamiare</span>
                  </div>
                  <span className="text-[var(--text-muted)] group-hover:text-[var(--accent)]">→</span>
                </a>

                <a
                  href="https://www.instagram.com/wiedzaszytanamiare"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playSound("click")}
                  className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 hover:border-[var(--accent)]/40 transition-colors flex items-center justify-between group"
                >
                  <div>
                    <span className="block text-sm font-medium text-[var(--text)] group-hover:text-[var(--accent)] transition-colors">
                      Instagram
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)]">@wiedzaszytanamiare</span>
                  </div>
                  <span className="text-[var(--text-muted)] group-hover:text-[var(--accent)]">→</span>
                </a>
              </div>
            </div>

            <p className="p-4 rounded-[16px] bg-[var(--surface-2)]/60 text-[13px] text-[var(--text-muted)] italic leading-[1.65] border border-[var(--border)]/50 font-serif">
              „Masz pomysł na nową funkcję, zauważyłeś literówkę w notatce z Baroku lub masz pytanie o dostęp? Napisz śmiało — odpisujemy każdemu.”
            </p>
          </div>
        </div>
      </div>

      <CozyNotification notification={cozyNotification} onClose={() => setCozyNotification(null)} />
    </div>
  );
}