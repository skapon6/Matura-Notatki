// components/ClimaticSettingsModal.tsx
"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { playSound, getSoundProfile, setSoundProfile, SoundProfile } from "../lib/sounds";
import { CozyTheme } from "../lib/theme";
import { translateAuthError, validatePasswordStrength } from "../lib/auth-utils";

export type TabType = "climate" | "account" | "goal";

interface ClimaticSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  cozyTheme: CozyTheme;
  setCozyTheme: (theme: CozyTheme) => void;
  user: any;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
  initialTab?: TabType;
}

export const ClimaticSettingsModal: React.FC<ClimaticSettingsModalProps> = ({
  isOpen,
  onClose,
  cozyTheme,
  setCozyTheme,
  user,
  triggerNotification,
  initialTab = "climate",
}) => {
  const getInitialTab = (): TabType => {
    if (typeof window !== "undefined") {
      const target = (window as any).__TARGET_SETTINGS_TAB;
      if (target === "account" || target === "climate" || target === "goal") {
        return target;
      }
    }
    return initialTab;
  };

  const [activeTab, setActiveTab] = useState<TabType>(getInitialTab);
  const [loading, setLoading] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [studyGoal, setStudyGoal] = useState<number>(25);
  const [soundProfile, setSoundProfileState] = useState<SoundProfile>("thock");

  useEffect(() => {
    if (isOpen) {
      if (typeof window !== "undefined" && (window as any).__TARGET_SETTINGS_TAB) {
        setActiveTab((window as any).__TARGET_SETTINGS_TAB);
        (window as any).__TARGET_SETTINGS_TAB = null;
      } else if (initialTab) {
        setActiveTab(initialTab);
      }
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedGoal = localStorage.getItem("cozy_study_goal");
      if (savedGoal) {
        setStudyGoal(parseInt(savedGoal));
      }
      setSoundProfileState(getSoundProfile());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword !== confirmPassword) {
      triggerNotification("Nowe hasła nie są identyczne. Upewnij się, że wpisałeś je poprawnie.", "error");
      return;
    }

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      triggerNotification(passwordError, "error");
      return;
    }

    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user?.email,
        password: oldPassword,
      });

      if (signInError) {
        triggerNotification("Podane obecne hasło jest niepoprawne!", "error");
        setLoading(false);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        triggerNotification(translateAuthError(updateError.message), "error");
      } else {
        // Unieważnij sesje na innych urządzeniach po zmianie hasła
        await supabase.auth.signOut({ scope: "others" }).catch(() => {});
        playSound("success");
        triggerNotification("Hasło zostało pomyślnie zaktualizowane.", "success");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (err) {
      console.error(err);
      triggerNotification("Wystąpił błąd serwera podczas zmiany hasła.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== "USUŃ") {
      triggerNotification("Wpisz słowo USUŃ, aby potwierdzić decyzję.", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/user/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user?.id,
          userEmail: user?.email,
        }),
      });
      const data = await response.json();

      if (response.ok && data.success) {
        triggerNotification("Twoje konto zostało pomyślnie usunięte.", "success");
        await supabase.auth.signOut();
        window.location.href = "/";
      } else {
        triggerNotification(data.error || "Nie udało się usunąć konta.", "error");
      }
    } catch (err) {
      console.error(err);
      triggerNotification("Błąd połączenia z serwerem podczas usuwania konta.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveGoal = (minutes: number) => {
    playSound("success");
    setStudyGoal(minutes);
    if (typeof window !== "undefined") {
      localStorage.setItem("cozy_study_goal", minutes.toString());
    }
    triggerNotification(`Dzienny cel nauki ustawiony na ${minutes} minut.`, "success");
  };

  const inputClass =
    "w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[14px] py-2.5 px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/75 focus:outline-none focus:border-[var(--accent)] transition-colors duration-200";

  return (
    <div
      data-theme={cozyTheme}
      className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 z-50 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="cozy-card w-full max-w-xl rounded-[24px] flex flex-col max-h-[86vh] overflow-hidden">
        {/* Nagłówek */}
        <div className="p-6 border-b border-[var(--border)]/60 flex items-center justify-between gap-4">
          <div>
            <h2 id="settings-modal-title" className="text-xl font-serif font-medium text-[var(--text)]">
              Centrum Ustawień
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
              Dostosuj klimat, konto i cele nauki
            </p>
          </div>
          <button
            onClick={() => {
              playSound("click");
              onClose();
            }}
            aria-label="Zamknij ustawienia"
            className="p-2 rounded-full bg-[var(--surface-2)] hover:bg-[var(--border)]/70 text-[var(--text-muted)] hover:text-[var(--text)] active:scale-[0.98] transition-all duration-200 cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Zakładki */}
        <div className="flex border-b border-[var(--border)]/50 bg-[var(--bg)]/40 px-5 py-3 gap-2">
          {[
            { id: "climate", label: "Klimat" },
            { id: "account", label: "Konto" },
            { id: "goal", label: "Cel nauki" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                playSound("click");
                setActiveTab(tab.id as TabType);
              }}
              className={`text-[13px] px-4 py-1.5 rounded-full font-medium transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[var(--accent)] text-[var(--bg)] font-semibold"
                  : "bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Treść zakładek */}
        <div className="p-6 overflow-y-auto scroll-region flex-1">
          {activeTab === "climate" && (
            <div className="flex flex-col gap-4">
              <p className="text-[13px] text-[var(--text-muted)] leading-[1.65]">
                Wybierz otoczenie wizualne, które najbardziej ułatwia Ci skupienie. Kolorystyka i tło całej aplikacji dostosują się natychmiast:
              </p>

              <div className="flex flex-col gap-3">
                {[
                  {
                    id: "library",
                    title: "Biblioteka",
                    desc: "Ciepłe odcienie brązu, zapach kawy i papieru. Klasyczna strefa nauki.",
                    swatch: "#1c1815",
                  },
                  {
                    id: "rainy",
                    title: "Deszczowy Dzień",
                    desc: "Głęboki grafit, spokojna stal i relaksujący szum deszczu za szybą.",
                    swatch: "#171b20",
                  },
                  {
                    id: "fireplace",
                    title: "Ciepły Kominek",
                    desc: "Ciemny orzech, przytulny blask ognia i kojąca atmosfera wieczoru.",
                    swatch: "#201715",
                  },
                  {
                    id: "minimal",
                    title: "Ciemny Minimalizm",
                    desc: "Czysta, neutralna ciemna szarość i grafit bez ciepłej poświaty. Maksymalne skupienie.",
                    swatch: "#141416",
                  },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      playSound("click");
                      setCozyTheme(item.id as CozyTheme);
                      localStorage.setItem("app_theme", item.id);
                    }}
                    className={`p-4 rounded-[18px] border text-left flex items-center gap-4 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                      cozyTheme === item.id
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)]/60 bg-[var(--surface-2)]/55 hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full shrink-0 border border-[var(--border)]"
                      style={{ backgroundColor: item.swatch }}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-base font-medium text-[var(--text)] font-serif">
                        {item.title}
                      </span>
                      <span className="text-[13px] text-[var(--text-muted)] leading-[1.6]">
                        {item.desc}
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Dźwięki interfejsu */}
              <div className="pt-4 mt-1 border-t border-[var(--border)]/50">
                <p className="text-[13px] font-medium text-[var(--text)] mb-1">
                  Dźwięki kliknięć
                </p>
                <p className="text-[13px] text-[var(--text-muted)] mb-3">
                  Wybierz brzmienie przycisków — kliknij, aby od razu odsłuchać:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "thock" as SoundProfile, label: "Thock" },
                    { id: "kalimba" as SoundProfile, label: "Kalimba" },
                    { id: "paper" as SoundProfile, label: "Papier" },
                    { id: "muted" as SoundProfile, label: "Cisza" },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSoundProfile(option.id);
                        setSoundProfileState(option.id);
                        if (option.id !== "muted") {
                          playSound("click", option.id);
                        }
                      }}
                      className={`py-2 px-3 rounded-full text-[13px] font-medium border transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                        soundProfile === option.id
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                          : "border-[var(--border)]/60 bg-[var(--surface-2)]/55 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                {soundProfile !== "muted" && (
                  <div className="flex items-center gap-2 mt-3 text-[13px] text-[var(--text-muted)]">
                    <span>Odsłuchaj powiadomienia:</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound("success", soundProfile);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--accent-2-soft)] text-[var(--accent-2)] hover:brightness-110 active:scale-[0.97] transition-all cursor-pointer font-medium"
                    >
                      Sukces
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSound("error", soundProfile);
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--danger-soft)] text-[var(--danger)] hover:brightness-110 active:scale-[0.97] transition-all cursor-pointer font-medium"
                    >
                      Błąd
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "account" && (
            <div className="flex flex-col gap-6">
              <form onSubmit={handlePasswordChange} className="flex flex-col gap-3.5 pb-6 border-b border-[var(--border)]/50">
                <h3 className="text-sm font-medium text-[var(--accent)]">
                  Zmień hasło dostępu
                </h3>
                <div className="flex flex-col gap-3">
                  <input
                    type="password"
                    placeholder="Wpisz obecne hasło"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    required
                    disabled={loading}
                    className={inputClass}
                  />
                  <input
                    type="password"
                    placeholder="Wpisz nowe hasło (min. 8 znaków, cyfra i litera)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={8}
                    disabled={loading}
                    className={inputClass}
                  />
                  <input
                    type="password"
                    placeholder="Powtórz nowe hasło"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    disabled={loading}
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold rounded-[14px] text-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? "Przetwarzanie..." : "Zatwierdź zmianę hasła"}
                  </button>
                </div>
              </form>

              <form onSubmit={handleDeleteAccount} className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-[var(--danger)]">
                  Strefa zagrożenia: usuń konto
                </h3>
                <p className="text-[13px] text-[var(--text-muted)] leading-[1.65]">
                  Usunięcie konta jest <strong className="text-[var(--text)]">trwałe i nieodwracalne</strong>. Spowoduje natychmiastowe skasowanie Twoich postępów, tokenów oraz historii ocen.
                </p>
                <div className="flex flex-col gap-3 mt-1">
                  <input
                    type="text"
                    placeholder="Wpisz słowo 'USUŃ', aby potwierdzić"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    required
                    disabled={loading}
                    className="w-full bg-[var(--surface-2)] border border-[var(--danger)]/40 rounded-[14px] py-2.5 px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/75 focus:outline-none focus:border-[var(--danger)] transition-colors duration-200"
                  />
                  <button
                    type="submit"
                    disabled={loading || deleteConfirmText.trim().toUpperCase() !== "USUŃ"}
                    className="w-full py-2.5 bg-[var(--danger-soft)] border border-[var(--danger)]/45 hover:bg-[var(--danger)] text-[var(--danger)] hover:text-[var(--bg)] font-semibold rounded-[14px] text-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? "Usuwanie konta..." : "Trwale usuń moje konto"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === "goal" && (
            <div className="flex flex-col gap-5">
              <div>
                <h3 className="text-sm font-medium text-[var(--accent)]">
                  Ustaw swój dzienny cel nauki
                </h3>
                <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.65]">
                  Wybierz, ile minut dziennie chcesz poświęcić na naukę:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  { time: 25, label: "25 minut (1 sesja)", desc: "Na szybką, codzienną powtórkę lektury." },
                  { time: 50, label: "50 minut (2 sesje)", desc: "Optymalny czas dla systematycznej nauki." },
                  { time: 75, label: "75 minut (3 sesje)", desc: "Głębsze przyswajanie materiału." },
                  { time: 100, label: "100 minut (4 sesje)", desc: "Intensywna powtórka przed egzaminem." },
                ].map((item) => (
                  <button
                    key={item.time}
                    onClick={() => handleSaveGoal(item.time)}
                    className={`p-4 rounded-[18px] border text-left flex flex-col gap-1 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                      studyGoal === item.time
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)]/60 bg-[var(--surface-2)]/55 hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <span className="text-sm font-medium text-[var(--text)] font-serif">
                      {item.label}
                    </span>
                    <span className="text-[13px] text-[var(--text-muted)] leading-[1.6]">
                      {item.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
