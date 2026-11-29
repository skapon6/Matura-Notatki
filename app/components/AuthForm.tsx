// app/components/AuthForm.tsx
"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { translateAuthError, validatePasswordStrength } from "../lib/auth-utils";
import { ThemeClasses } from "../lib/theme";
import Link from "next/link";

interface AuthFormProps {
  currentTheme: ThemeClasses;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
}

const BLOCKED_DOMAINS = [
  "temp-mail.org", "10minutemail.com", "yopmail.com", "guerrillamail.com",
  "mailinator.com", "trashmail.com", "dispostable.com", "getairmail.com",
  "throwawaymail.com", "maildrop.cc", "tempmail.com", "sharklasers.com", "necub.com",
  "mtupu.com", "laoia.com", "jbsze.com", "04.tml.waw.pl", "ozsaip.com",
  "guerillamailblock.com", "guerillamail.net", "guerillamail.org",
  "yopmail.fr", "yopmail.net", "cool.fr.to", "jetable.org", "temp-mail.ru",
  "temp-mail.co", "temporary-mail.net", "generator.email", "emaildeck.com",
  "moakt.com", "10minutemail.net", "tempmailaddress.com", "spambox.us",
  "crazymailing.com", "armyspy.com", "cuvox.de", "dayrep.com",
  "fleckens.hu", "gustr.com", "teleworm.us", "spydeer.me", "10minutemail.co.za",
  "lidugw.com", "laoia.com", "dyleris.com", "gonrr.net",
];

const isDisposableEmail = (email: string): boolean => {
  const domain = email.split("@")[1]?.toLowerCase();
  return BLOCKED_DOMAINS.includes(domain);
};

export const AuthForm: React.FC<AuthFormProps> = ({ triggerNotification }) => {
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [isRegisterForm, setIsRegisterForm] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [authFormLoading, setAuthFormLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      const search = window.location.search;
      if (hash.includes("type=recovery") || search.includes("type=recovery")) {
        setIsRecoveryMode(true);
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecoveryMode(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const resetPasswordFields = () => {
    setAuthPassword("");
    setConfirmPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFormLoading(true);

    try {
      if (isRecoveryMode) {
        const strengthError = validatePasswordStrength(newPassword);
        if (strengthError) {
          triggerNotification(strengthError, "error");
          setAuthFormLoading(false);
          return;
        }

        if (newPassword !== confirmNewPassword) {
          triggerNotification("Nowe hasła nie są identyczne. Wpisz je poprawnie w obu polach.", "error");
          setAuthFormLoading(false);
          return;
        }

        if (typeof window !== "undefined" && window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.substring(1));
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");

          if (accessToken && refreshToken) {
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
          }
        }

        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (error) {
          triggerNotification(translateAuthError(error.message), "error");
        } else {
          triggerNotification("Twoje hasło zostało pomyślnie zaktualizowane! Możesz się zalogować.", "success");
          setIsRecoveryMode(false);
          setIsForgotPassword(false);
          setIsRegisterForm(false);
          resetPasswordFields();

          if (typeof window !== "undefined") {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      } else if (isForgotPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(authEmail, {
          redirectTo: `${window.location.origin}/reset-hasla`,
        });

        if (error) {
          triggerNotification(translateAuthError(error.message), "error");
        } else {
          triggerNotification("Link do zresetowania hasła został wysłany na Twój adres e-mail!", "success");
          setIsForgotPassword(false);
        }
      } else if (isRegisterForm) {
        if (isDisposableEmail(authEmail)) {
          triggerNotification(
            "Rejestracja za pomocą tymczasowych adresów e-mail jest zablokowana. Użyj prawdziwej skrzynki pocztowej (np. Gmail, Onet, WP).",
            "error"
          );
          setAuthFormLoading(false);
          return;
        }

        if (!acceptTerms) {
          triggerNotification("Musisz zaakceptować regulamin i politykę prywatności, aby założyć konto.", "error");
          setAuthFormLoading(false);
          return;
        }

        const strengthError = validatePasswordStrength(authPassword);
        if (strengthError) {
          triggerNotification(strengthError, "error");
          setAuthFormLoading(false);
          return;
        }

        if (authPassword !== confirmPassword) {
          triggerNotification(
            "Podane hasła nie są identyczne. Upewnij się, że wpisałeś je poprawnie w obu polach.",
            "error"
          );
          setAuthFormLoading(false);
          return;
        }

        const { error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
        });

        if (error) {
          triggerNotification(translateAuthError(error.message), "error");
        } else {
          triggerNotification("Konto zostało utworzone pomyślnie! Sprawdź e-mail, aby je aktywować.", "success");
          setIsRegisterForm(false);
          resetPasswordFields();
        }
      } else {
        if (typeof window !== "undefined") {
          sessionStorage.setItem("is_logging_in", "true");
        }

        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });

        if (error) {
          if (typeof window !== "undefined") {
            sessionStorage.removeItem("is_logging_in");
          }
          triggerNotification(translateAuthError(error.message), "error");
        } else {
          if (data?.user && typeof window !== "undefined") {
            const newSessionId = crypto.randomUUID();
            localStorage.setItem("user_session_id", newSessionId);

            await supabase
              .from("profiles")
              .update({ current_session_id: newSessionId })
              .eq("id", data.user.id);

            sessionStorage.removeItem("is_logging_in");
          }

          triggerNotification("Zalogowano pomyślnie.", "success");
          resetPasswordFields();
        }
      }
    } catch (err) {
      triggerNotification("Wystąpił nieoczekiwany błąd serwera.", "error");
    } finally {
      setAuthFormLoading(false);
    }
  };

  const getFormTitle = () => {
    if (isRecoveryMode) return "Ustaw nowe hasło";
    if (isForgotPassword) return "Przywracanie hasła";
    if (isRegisterForm) return "Załóż konto";
    return "Zaloguj się";
  };

  const inputClass =
    "w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[14px] py-2.5 px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--accent)] transition-colors duration-200 font-sans";

  return (
    <div className="cozy-card w-full max-w-md p-7 sm:p-8 rounded-[24px]">
      <h2 className="text-2xl font-serif font-medium text-[var(--text)] mb-1.5">
        {getFormTitle()}
      </h2>
      <p className="text-[13px] text-[var(--text-muted)] mb-6 leading-[1.65]">
        {isRecoveryMode && "Wpisz nowe hasło do swojego konta."}
        {isForgotPassword && "Podaj swój adres e-mail, a wyślemy link do zresetowania hasła."}
        {isRegisterForm && "Utwórz darmowe konto, aby korzystać z notatek i modułów AI."}
        {!isRegisterForm && !isForgotPassword && !isRecoveryMode && "Wpisz swoje dane, aby wrócić do materiałów i postępów."}
      </p>

      <form onSubmit={handleAuthSubmit} className="flex flex-col gap-4">
        {isRecoveryMode ? (
          <>
            <div>
              <label className="text-[13px] font-medium text-[var(--text-muted)] block mb-1.5">
                Nowe hasło
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[var(--text-muted)] block mb-1.5">
                Powtórz nowe hasło
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className={inputClass}
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="text-[13px] font-medium text-[var(--text-muted)] block mb-1.5">
                Adres e-mail
              </label>
              <input
                type="email"
                required
                placeholder="twoj@email.pl"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            {!isForgotPassword && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-medium text-[var(--text-muted)]">
                    Hasło
                  </label>
                  {!isRegisterForm && (
                    <button
                      type="button"
                      onClick={() => setIsForgotPassword(true)}
                      className="text-[13px] text-[var(--accent)] hover:underline transition-colors cursor-pointer"
                    >
                      Nie pamiętasz hasła?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            {isRegisterForm && (
              <>
                <div>
                  <label className="text-[13px] font-medium text-[var(--text-muted)] block mb-1.5">
                    Powtórz hasło
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="flex items-start gap-2.5 pt-1">
                  <input
                    type="checkbox"
                    id="acceptTerms"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="w-4 h-4 rounded cursor-pointer accent-[var(--accent)] mt-0.5 shrink-0"
                  />
                  <label htmlFor="acceptTerms" className="text-[13px] text-[var(--text-muted)] leading-relaxed cursor-pointer select-none">
                    Akceptuję{" "}
                    <Link href="/regulamin" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline underline-offset-2">
                      Regulamin
                    </Link>{" "}
                    oraz{" "}
                    <Link href="/prywatnosc" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline underline-offset-2">
                      Politykę Prywatności
                    </Link>
                    .
                  </label>
                </div>
              </>
            )}
          </>
        )}

        <button
          type="submit"
          disabled={authFormLoading}
          className="w-full py-2.5 rounded-[14px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold transition-all duration-200 active:scale-[0.98] text-sm mt-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {authFormLoading
            ? "Przetwarzanie..."
            : isRecoveryMode
              ? "Zapisz nowe hasło"
              : isForgotPassword
                ? "Wyślij link resetujący"
                : isRegisterForm
                  ? "Utwórz konto"
                  : "Zaloguj się"}
        </button>

        <div className="flex flex-col items-center gap-2 pt-4 border-t border-[var(--border)]/50 mt-1 text-[13px] text-[var(--text-muted)]">
          {isForgotPassword ? (
            <button
              type="button"
              onClick={() => setIsForgotPassword(false)}
              className="text-[var(--accent)] hover:underline font-medium transition-colors cursor-pointer"
            >
              Wróć do logowania
            </button>
          ) : isRegisterForm ? (
            <p>
              Masz już konto?{" "}
              <button
                type="button"
                onClick={() => {
                  setIsRegisterForm(false);
                  resetPasswordFields();
                }}
                className="text-[var(--accent)] hover:underline font-medium transition-colors ml-1 cursor-pointer"
              >
                Zaloguj się
              </button>
            </p>
          ) : !isRecoveryMode ? (
            <p>
              Nie masz jeszcze konta?{" "}
              <button
                type="button"
                onClick={() => {
                  setIsRegisterForm(true);
                  resetPasswordFields();
                }}
                className="text-[var(--accent)] hover:underline font-medium transition-colors ml-1 cursor-pointer"
              >
                Zarejestruj się
              </button>
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
};
