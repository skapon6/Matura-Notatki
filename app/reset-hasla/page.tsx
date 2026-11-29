// app/reset-hasla/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { getThemeClasses, CozyTheme } from "../lib/theme";
import Link from "next/link";
import { translateAuthError, validatePasswordStrength } from "../lib/auth-utils";


export default function ResetHaslaPage() {
  const router = useRouter();
  const [currentTheme, setCurrentTheme] = useState<any>(getThemeClasses("library"));

  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCurrentTheme(getThemeClasses(savedTheme));
    }
  }, []);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [success, setSuccess] = useState(false);

  // Upewniamy się, że token z adresu URL został poprawnie załadowany do sesji
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      if (accessToken && refreshToken) {
        supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      }
    }
  }, []);

    const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    // 1. Sprawdzamy siłę hasła jednolitą funkcją
    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
        setErrorMsg(passwordError);
        return;
    }

    // 2. Sprawdzamy powtórzenie hasła
    if (newPassword !== confirmPassword) {
        setErrorMsg("Wpisane hasła nie są identyczne.");
        return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        // TŁUMACZENIE BŁĘDU NA JĘZYK POLSKI
        setErrorMsg(translateAuthError(error.message));
      } else {
        setSuccess(true);
        setTimeout(() => {
          router.push("/");
        }, 2500);
      }
    } catch {
      setErrorMsg("Wystąpił nieoczekiwany błąd połączenia.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-dvh flex flex-col justify-center items-center p-6 bg-[var(--bg)] text-[var(--text)] font-sans overflow-x-clip">
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="cozy-card relative z-10 w-full max-w-md rounded-[24px] p-7 sm:p-8 flex flex-col gap-6">
        <div className="text-center">
          <h1 className="text-2xl font-serif font-medium text-[var(--text)]">Ustal nowe hasło</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-1">
            Wpisz nowe, bezpieczne hasło do swojego konta.
          </p>
        </div>

        {success ? (
          <div className="p-4 rounded-[16px] bg-[var(--accent-2-soft)] border border-[var(--accent-2)]/40 text-[var(--accent-2)] text-[13px] text-center leading-[1.6]">
            <strong>Hasło zostało pomyślnie zmienione.</strong>
            <br />
            Za chwilę zostaniesz przekierowany do kącika maturalnego...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {errorMsg && (
              <div className="p-3.5 rounded-[14px] bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-[var(--danger)] text-[13px] text-center leading-relaxed">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] text-[var(--text-muted)] font-medium">Nowe hasło</label>
              <input
                type="password"
                placeholder="Min. 8 znaków, litera i cyfra"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                disabled={loading}
                className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[14px] py-2.5 px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/65 focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] text-[var(--text-muted)] font-medium">Powtórz nowe hasło</label>
              <input
                type="password"
                placeholder="Wpisz ponownie nowe hasło"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                disabled={loading}
                className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[14px] py-2.5 px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/65 focus:outline-none focus:border-[var(--accent)] transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 mt-1 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold rounded-full text-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              {loading ? "Zapisywanie nowego hasła..." : "Zapisz nowe hasło"}
            </button>
          </form>
        )}

        <div className="text-center pt-3 border-t border-[var(--border)]/50">
          <Link href="/" className="text-[13px] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors">
            ← Wróć do strony głównej
          </Link>
        </div>
      </div>
    </div>
  );
}