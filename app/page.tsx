"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "./lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { getThemeClasses, CozyTheme } from "./lib/theme";
import { playSound } from "./lib/sounds";
import { Header } from "./components/Header";
import { CozyGlowCard } from "./components/CozyGlowCard";

import { CozyNotification } from "./components/CozyNotification";
import { ClimaticSettingsModal } from "./components/ClimaticSettingsModal";
import { CozyMug } from "./components/CozyMug";
import { PomodoroTimer } from "./components/PomodoroTimer";
import { QuoteCard } from "./components/QuoteCard";
import { AuthForm } from "./components/AuthForm";
import { PaymentTiers } from "./components/PaymentTiers";
import { NotesBrowser } from "./components/NotesBrowser";
import { PersonalNotesList } from "./components/PersonalNotesList";
import { PersonalNotesModal } from "./components/PersonalNotesModal";
import { MaturaCountdown } from "./components/MaturaCountdown";
import { TokenRechargeModal } from "./components/TokenRechargeModal";
import { HelpModal } from "./components/HelpModal";

export default function Home() {
  const router = useRouter();

  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");

  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  const [isGuestPreview, setIsGuestPreview] = useState(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);

  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [personalNotes, setPersonalNotes] = useState<any[]>([]);
  const [personalNotesLoading, setPersonalNotesLoading] = useState(false);
  const [isPersonalNotesOpen, setIsPersonalNotesOpen] = useState(false);
  const [selectedPersonalNote, setSelectedPersonalNote] = useState<any | null>(null);

  const [paymentLoading, setPaymentLoading] = useState(false);
  const [activePaymentTier, setActivePaymentTier] = useState<string | null>(null);

  const CURRENT_TOS_VERSION = "tos_accepted_v2";
  const CURRENT_PRIVACY_VERSION = "privacy_accepted_v2";

  const [legalBannerState, setLegalBannerState] = useState<{
    show: boolean;
    type: "both" | "tos" | "privacy";
  }>({ show: false, type: "both" });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const acceptedTos = localStorage.getItem(CURRENT_TOS_VERSION);
      const acceptedPrivacy = localStorage.getItem(CURRENT_PRIVACY_VERSION);

      if (!acceptedTos && !acceptedPrivacy) {
        setLegalBannerState({ show: true, type: "both" });
      } else if (!acceptedPrivacy) {
        setLegalBannerState({ show: true, type: "privacy" });
      } else if (!acceptedTos) {
        setLegalBannerState({ show: true, type: "tos" });
      }
    }
  }, []);

  const acceptLegal = () => {
    localStorage.setItem(CURRENT_TOS_VERSION, "true");
    localStorage.setItem(CURRENT_PRIVACY_VERSION, "true");
    setLegalBannerState({ show: false, type: "both" });
    playSound("success");
  };

  const [cozyNotification, setCozyNotification] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const triggerNotification = (message: string, type: "success" | "error" | "info" = "info") => {
    setCozyNotification({ message, type });
    if (type === "success") playSound("success");
    else if (type === "error") playSound("error");
    else playSound("click");
    setTimeout(() => setCozyNotification(null), 4500);
  };

  useEffect(() => {
    async function checkInitialSession() {
      setAuthLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        setIsGuestPreview(false);
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    }

    checkInitialSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUser(session.user);
        setIsGuestPreview(false);
      } else {
        setUser(null);
        setHasAccess(false);
      }
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    async function fetchProfile() {
      if (!user) {
        setProfile(null);
        setHasAccess(false);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      const { data: profileData, error } = await supabase
        .from("profiles")
        .select("subscription_status, essay_credits, expires_at")
        .eq("id", user.id)
        .single();

      if (profileData && !error) {
        setProfile(profileData);
        const activeStatuses = ["mini", "medium", "premium", "admin", "paid"];
        const isStatusActive = activeStatuses.includes(profileData.subscription_status);

        let isExpired = false;
        if (profileData.expires_at) {
          const expirationTime = new Date(profileData.expires_at).getTime();
          isExpired = Date.now() > expirationTime;
        }

        setHasAccess(isStatusActive && !isExpired);
      } else {
        setProfile(null);
        setHasAccess(false);
      }
      setProfileLoading(false);
    }

    fetchProfile();
  }, [user]);

  useEffect(() => {
    async function fetchNotes() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("notes")
          .select("id, title, slug, era, type, difficulty, read_time, chips, content, is_free");
        if (!error && data) setNotes(data as any[]);
      } catch (err) {
        console.error("Error fetching notes:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchNotes();
  }, []);

  useEffect(() => {
    async function fetchPersonalNotes() {
      if (!user) {
        setPersonalNotes([]);
        return;
      }
      setPersonalNotesLoading(true);
      try {
        const { data, error } = await supabase
          .from("personal_notes")
          .select("*")
          .order("created_at", { ascending: false });
        if (!error && data) setPersonalNotes(data);
      } catch (err) {
        console.error("Error fetching personal notes:", err);
      } finally {
        setPersonalNotesLoading(false);
      }
    }
    fetchPersonalNotes();
  }, [user]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("payment") === "success") {
        triggerNotification("Dziękujemy za zakup. Twoje konto i tokeny zostały zaktualizowane.", "success");
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      if (urlParams.get("session") === "expired") {
        triggerNotification("Zostałeś wylogowany, ponieważ zalogowano się na Twoje konto z innego urządzenia.", "error");
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCozyTheme(savedTheme);
    }
  }, []);

  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const isInteractive =
        target.closest("button") ||
        target.closest("a") ||
        target.closest("[role='button']") ||
        window.getComputedStyle(target).cursor === "pointer";

      if (isInteractive) {
        playSound("click");
      }
    };
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  const handlePaymentInit = async (tier: "mini" | "medium" | "premium") => {
    if (!user) {
      triggerNotification("Zaloguj się lub załóż darmowe konto, aby odblokować ten pakiet.", "info");
      setIsGuestPreview(false);
      return;
    }
    setPaymentLoading(true);
    setActivePaymentTier(tier);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const data = await response.json();
      if (data.url) window.location.href = data.url;
      else triggerNotification("Wystąpił błąd płatności: " + (data.error || "Brak linku"), "error");
    } catch (err) {
      console.error(err);
      triggerNotification("Błąd połączenia z serwerem płatności.", "error");
    } finally {
      setPaymentLoading(false);
      setActivePaymentTier(null);
    }
  };

  const handlePremiumNavigation = (path: string) => {
    if (!user) {
      triggerNotification("Załóż bezpłatne konto, aby skorzystać z tej funkcji.", "info");
      setIsGuestPreview(false);
      return;
    }
    if (path === "/ocenianie-rozprawek" || path === "/matura-ustna" || path === "/notes" || path === "/mapa-mysli") {
      router.push(path);
    } else if (!hasAccess) {
      triggerNotification("Ta funkcja wymaga aktywnego pakietu.", "error");
    } else {
      router.push(path);
    }
  };

  const handleOpenPersonalNotes = (note?: any) => {
    if (!user) {
      triggerNotification("Zaloguj się, aby zapisywać ulubione cytaty.", "info");
      setIsGuestPreview(false);
      return;
    }
    if (note) setSelectedPersonalNote(note);
    else setSelectedPersonalNote(null);
    setIsPersonalNotesOpen(true);
  };

  const currentTheme = getThemeClasses(cozyTheme);

  if (authLoading) {
    return (
      <div data-theme={cozyTheme} className="min-h-dvh bg-[var(--bg)] text-[var(--text-muted)] flex items-center justify-center p-8">
        <p className="text-base font-serif italic">Wczytywanie...</p>
      </div>
    );
  }

  return (
    <div
      data-theme={cozyTheme}
      className="relative min-h-dvh flex flex-col transition-colors duration-300 bg-[var(--bg)] text-[var(--text)] font-sans overflow-x-clip"
    >
      {/* Tło: subtelna winieta, ziarno filmu i pyłki w świetle lampki (wyłącznie pod treścią) */}
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />
      <div className="lofi-dust-layer" aria-hidden="true">
        <span className="dust-mote dust-mote-1" />
        <span className="dust-mote dust-mote-2" />
        <span className="dust-mote dust-mote-3" />
        <span className="dust-mote dust-mote-4" />
      </div>

      <div className="relative z-10 flex flex-col min-h-dvh">
        <Header
          currentTheme={currentTheme}
          user={user}
          profile={profile}
          hasAccess={hasAccess}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
          onOpenTokens={() => {
            if (!user) {
              triggerNotification("Zaloguj się, aby zarządzać tokenami.", "info");
              setIsGuestPreview(false);
              return;
            }
            setIsTokenModalOpen(true);
          }}
          onOpenPersonalNotes={handleOpenPersonalNotes}
          handlePremiumNavigation={handlePremiumNavigation}
        />

        {/* Baner trybu demo */}
        {!user && isGuestPreview && (
          <div className="w-full border-b border-[var(--border)]/50 bg-[var(--surface)]/90 px-4 sm:px-6 py-2.5">
            <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-[13px] text-[var(--text-muted)] text-center sm:text-left">
                Przeglądasz wersję demonstracyjną. Przetestuj muzykę, timer i bazę opracowań lektur.
              </p>
              <button
                onClick={() => {
                  playSound("click");
                  setIsGuestPreview(false);
                }}
                className="shrink-0 px-4 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-[13px] active:scale-[0.98] transition-all duration-200 cursor-pointer"
              >
                Zaloguj się lub załóż konto
              </button>
            </div>
          </div>
        )}

        {/* Baner aktualizacji regulaminu */}
        {user && legalBannerState.show && (
          <div className="w-full border-b border-[var(--border)]/50 bg-[var(--surface)]/90 px-4 sm:px-6 py-2.5">
            <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-[13px] text-[var(--text-muted)] text-center sm:text-left leading-relaxed">
                {legalBannerState.type === "both" && (
                  <>
                    Zaktualizowaliśmy{" "}
                    <Link href="/regulamin" className="text-[var(--accent)] underline underline-offset-2">
                      Regulamin Serwisu
                    </Link>{" "}
                    oraz{" "}
                    <Link href="/prywatnosc" className="text-[var(--accent)] underline underline-offset-2">
                      Politykę Prywatności
                    </Link>
                    .
                  </>
                )}
                {legalBannerState.type === "privacy" && (
                  <>
                    Zaktualizowaliśmy{" "}
                    <Link href="/prywatnosc" className="text-[var(--accent)] underline underline-offset-2">
                      Politykę Prywatności
                    </Link>
                    .
                  </>
                )}
                {legalBannerState.type === "tos" && (
                  <>
                    Zaktualizowaliśmy{" "}
                    <Link href="/regulamin" className="text-[var(--accent)] underline underline-offset-2">
                      Regulamin Serwisu
                    </Link>
                    .
                  </>
                )}
              </p>
              <button
                onClick={acceptLegal}
                className="shrink-0 px-4 py-1.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-[13px] active:scale-[0.98] transition-all duration-200 cursor-pointer"
              >
                Akceptuję
              </button>
            </div>
          </div>
        )}

        {/* Główna zawartość */}
        {!user && !isGuestPreview ? (
          /* Widok 1: Ekran logowania */
          <main className="max-w-5xl mx-auto w-full px-6 py-12 sm:py-16 flex flex-col md:flex-row items-center justify-between gap-12 flex-1">
            <div className="max-w-md text-center md:text-left">
              <span className="text-[13px] font-medium text-[var(--accent)]">
                Matura z języka polskiego · 2026 / 2027
              </span>
              <h1 className="text-4xl sm:text-[2.75rem] font-serif font-medium text-[var(--text)] mt-3 leading-[1.15] tracking-tight">
                Zdasz maturę ze spokojem.
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[var(--text-muted)] leading-[1.65]">
                Cicha przestrzeń do nauki. Opracowania wszystkich lektur, epoki, fiszki oraz ocena rozprawek i matury ustnej według kryteriów CKE.
              </p>

              <div className="mt-7">
                <button
                  onClick={() => {
                    playSound("click");
                    setIsGuestPreview(true);
                  }}
                  className="w-full sm:w-auto py-3 px-6 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 text-[var(--text)] font-medium text-sm active:scale-[0.98] transition-all duration-200 cursor-pointer"
                >
                  Zobacz platformę w wersji demo →
                </button>
              </div>

              <blockquote className="mt-8 pl-4 border-l-2 border-[var(--accent)]/50 text-base italic font-serif text-[var(--text-muted)] text-left leading-[1.65]">
                „Czytanie książek to najpiękniejsza zabawa, jaką sobie ludzkość wymyśliła.”
                <footer className="not-italic font-sans text-[13px] mt-1.5">
                  — Wisława Szymborska
                </footer>
              </blockquote>
            </div>

            <AuthForm currentTheme={currentTheme} triggerNotification={triggerNotification} />
          </main>
        ) : (
          /* Widok 2: Pulpit nauki */
          <>
            {/* Górna sekcja powitania / pakietów */}
            <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 pt-6">
              {profileLoading && user ? (
                <div className="cozy-card p-5 animate-pulse flex items-center justify-between">
                  <div className="space-y-2 w-64">
                    <div className="h-5 bg-[var(--surface-2)] rounded w-3/4" />
                    <div className="h-3.5 bg-[var(--surface-2)] rounded w-full" />
                  </div>
                  <div className="h-6 bg-[var(--surface-2)] rounded-full w-24" />
                </div>
              ) : hasAccess ? (
                <div className="cozy-card rounded-[22px] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="font-serif font-medium text-2xl sm:text-[28px] tracking-tight text-[var(--text)] leading-tight">
                      Spokojnej nauki{user?.email ? `, ${user.email.split("@")[0]}` : ""}.
                    </h1>
                    <p className="text-[13px] text-[var(--text-muted)] mt-0.5 leading-[1.65]">
                      Masz pełny dostęp do bazy opracowań, fiszek, mapy myśli i modułów AI.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[13px] shrink-0">
                    <span className="px-3.5 py-1 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--accent)] font-medium">
                      Pakiet{" "}
                      {profile?.subscription_status
                        ? profile.subscription_status.charAt(0).toUpperCase() +
                          profile.subscription_status.slice(1)
                        : "Premium"}
                    </span>
                    {profile?.expires_at ? (
                      (() => {
                        const expDate = new Date(profile.expires_at);
                        const diffMs = expDate.getTime() - Date.now();
                        const diffDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
                        if (diffDays > 1000) {
                          return (
                            <span className="px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)]/60 text-[var(--text)]">
                              Dostęp bezterminowy
                            </span>
                          );
                        }
                        return (
                          <span className="px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)]/60 text-[var(--text)]">
                            Wygasa:{" "}
                            <strong>
                              {expDate.toLocaleDateString("pl-PL", {
                                day: "numeric",
                                month: "long",
                                year: "numeric",
                              })}
                            </strong>{" "}
                            <span className="text-[var(--text-muted)]">
                              ({diffDays} {diffDays === 1 ? "dzień" : "dni"})
                            </span>
                          </span>
                        );
                      })()
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)]/60 text-[var(--text)]">
                        Dostęp bezterminowy
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="cozy-card rounded-[24px] p-6 sm:p-7">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="max-w-xl">
                      <span className="text-[13px] font-medium text-[var(--accent)]">
                        {!user ? "Wersja demonstracyjna" : "Konto darmowe"}
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-serif font-medium text-[var(--text)] mt-1">
                        {!user
                          ? "Wybierz pakiet i ucz się we własnym tempie."
                          : "Odblokuj pełny dostęp do materiałów."}
                      </h1>
                    </div>

                    {!user && (
                      <button
                        onClick={() => {
                          playSound("click");
                          setIsGuestPreview(false);
                        }}
                        className="self-start md:self-auto px-5 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-[13px] active:scale-[0.98] transition-all duration-200 cursor-pointer"
                      >
                        Zaloguj się
                      </button>
                    )}
                  </div>

                  <PaymentTiers
                    paymentLoading={paymentLoading}
                    activePaymentTier={activePaymentTier}
                    handlePaymentInit={handlePaymentInit}
                  />

                  <p className="mt-4 text-[13px] text-[var(--text-muted)] leading-[1.65]">
                    Pakiety to zakupy jednorazowe na określony czas. W trakcie trwania aktywnego planu nie ma możliwości jego zmiany ani ulepszenia; w każdej chwili możesz dokupować tokeny AI.
                  </p>
                </div>
              )}
            </div>

            {/* Główna siatka 3-kolumnowa */}
            <main className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 flex-1 items-start">
              {/* Lewa kolumna */}
              <aside className="lg:col-span-3 flex flex-col gap-5">
                <MaturaCountdown currentTheme={currentTheme} />

                {/* Nawigacja + Asystenci AI */}
                <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[20px]">
                  <h3 className="text-[13px] font-medium text-[var(--text-muted)] px-2 mb-2">
                    Materiały
                  </h3>
                  <nav className="flex flex-col gap-1">
                    <Link
                      href="/notes"
                      className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-sm text-[var(--text)]"
                    >
                      <span>Wszystkie notatki</span>
                      <span className="text-[13px] text-[var(--text-muted)] tabular-nums">
                        {notes.length}
                      </span>
                    </Link>
                    <button
                      onClick={() => handlePremiumNavigation("/mapa-mysli")}
                      className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-sm text-left w-full cursor-pointer text-[var(--text)]"
                    >
                      <span>Mapa myśli</span>
                      {!hasAccess && <span className="text-[13px] text-[var(--text-muted)]">Premium</span>}
                    </button>
                    <button
                      onClick={() => handlePremiumNavigation("/postepy")}
                      className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-sm text-left w-full cursor-pointer text-[var(--text)]"
                    >
                      <span>Moje postępy</span>
                      {!hasAccess && <span className="text-[13px] text-[var(--text-muted)]">Premium</span>}
                    </button>
                    <button
                      onClick={() => handlePremiumNavigation("/fiszki")}
                      className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-sm text-left w-full cursor-pointer text-[var(--text)]"
                    >
                      <span>Fiszki</span>
                      {!hasAccess && <span className="text-[13px] text-[var(--text-muted)]">Premium</span>}
                    </button>
                  </nav>

                  <div className="border-t border-[var(--border)]/50 my-4" />

                  <h3 className="text-[13px] font-medium text-[var(--text-muted)] px-2 mb-2">
                    Asystenci AI
                  </h3>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => handlePremiumNavigation("/ocenianie-rozprawek")}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-[14px] bg-[var(--surface-2)]/70 hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text)] text-left w-full cursor-pointer"
                    >
                      <span>Edytor rozprawek</span>
                      <span className="text-[13px] text-[var(--accent)]">1 tok.</span>
                    </button>
                    <button
                      onClick={() => handlePremiumNavigation("/matura-ustna")}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-[14px] bg-[var(--surface-2)]/70 hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text)] text-left w-full cursor-pointer"
                    >
                      <span>Matura ustna</span>
                      <span className="text-[13px] text-[var(--accent)]">3 tok.</span>
                    </button>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-[var(--border)]/50 flex items-center justify-between px-1">
                    <span className="text-[13px] text-[var(--text-muted)]">
                      Tokeny:{" "}
                      <strong className="text-[var(--text)] tabular-nums">
                        {profile?.essay_credits ?? 0}
                      </strong>
                    </span>
                    <button
                      onClick={() => {
                        if (!user) {
                          triggerNotification("Zaloguj się, aby zarządzać tokenami.", "info");
                          setIsGuestPreview(false);
                          return;
                        }
                        setIsTokenModalOpen(true);
                      }}
                      className="text-[13px] font-medium text-[var(--accent)] hover:underline active:scale-[0.98] cursor-pointer"
                    >
                      Doładuj
                    </button>
                  </div>
                </CozyGlowCard>

                {/* Dekoracyjna ilustracja pokoju: oddychająca lampka biurkowa i kołysząca się roślinka */}
                <div
                  className="hidden lg:flex items-end justify-center gap-6 py-1.5 opacity-80 hover:opacity-100 transition-opacity duration-500 select-none group/desk"
                  aria-hidden="true"
                >
                  <svg
                    width="64"
                    height="62"
                    viewBox="0 0 64 62"
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="overflow-visible"
                  >
                    {/* Ciepła poświata lampki */}
                    <ellipse
                      cx="42"
                      cy="34"
                      rx="16"
                      ry="12"
                      fill="rgba(224,164,88,0.14)"
                      stroke="none"
                      className="lamp-glow-breathe"
                    />
                    {/* Lampka biurkowa */}
                    <path d="M18 54 H44" stroke="var(--accent)" />
                    <path d="M24 54 C24 50, 38 50, 38 54" stroke="var(--accent)" />
                    <path d="M31 50 L25 32 L38 18" />
                    <path d="M34 14 L49 23 L42 30 L28 21 Z" stroke="var(--accent)" fill="rgba(224,164,88,0.16)" />
                    <g className="lamp-glow-breathe">
                      <path d="M40 28 L44 33" stroke="var(--accent)" strokeOpacity="0.7" />
                      <path d="M35 30 L37 36" stroke="var(--accent)" strokeOpacity="0.55" />
                      <path d="M46 25 L52 28" stroke="var(--accent)" strokeOpacity="0.55" />
                    </g>
                  </svg>

                  <svg
                    width="58"
                    height="62"
                    viewBox="0 0 84 84"
                    fill="none"
                    stroke="var(--text-muted)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="overflow-visible"
                  >
                    {/* Roślinka doniczkowa (listki delikatnie kołyszą się w powietrzu) */}
                    <g className="plant-sway group-hover/desk:scale-[1.03] transition-transform duration-500">
                      <path d="M42 46 C42 34, 42 24, 42 16" />
                      <path d="M42 36 C32 34, 24 27, 22 18 C31 19, 38 25, 42 34" stroke="var(--accent-2)" />
                      <path d="M42 30 C52 28, 60 22, 62 13 C53 14, 46 20, 42 28" stroke="var(--accent-2)" />
                      <path d="M42 42 C34 40, 28 36, 25 30 C32 31, 38 35, 42 41" stroke="var(--accent-2)" />
                      <path d="M42 38 C50 37, 56 33, 59 27 C52 28, 46 32, 42 37" stroke="var(--accent-2)" />
                    </g>
                    <path d="M27 48 H57 L53 70 C52.5 72.5, 50.5 74, 48 74 H36 C33.5 74, 31.5 72.5, 31 70 L27 48 Z" stroke="var(--warm-2)" />
                    <path d="M25 48 H59" stroke="var(--warm-2)" />
                    <path d="M22 76 H62" strokeOpacity="0.45" />
                  </svg>
                </div>

                {/* Zapisane cytaty */}
                <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[22px] flex flex-col gap-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-[13px] font-medium text-[var(--text-muted)]">
                      Zapisane cytaty
                    </h3>
                    <span className="text-[13px] text-[var(--text-muted)] tabular-nums">
                      {personalNotes.length} / 100
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto scroll-region pr-1">
                    <PersonalNotesList
                      currentTheme={currentTheme}
                      personalNotes={personalNotes}
                      setPersonalNotes={setPersonalNotes}
                      triggerNotification={triggerNotification}
                      loading={personalNotesLoading}
                      onOpenModal={handleOpenPersonalNotes}
                    />
                  </div>
                </CozyGlowCard>
              </aside>

              {/* Środkowa kolumna: Baza notatek */}
              <section className="lg:col-span-6 flex flex-col gap-5 min-w-0">
                <NotesBrowser
                  notes={notes}
                  loading={loading}
                  hasAccess={hasAccess}
                  limit={5}
                  currentTheme={currentTheme}
                  triggerNotification={triggerNotification}
                />

                {!loading && notes.length > 5 && (
                  <Link
                    href="/notes"
                    onClick={() => playSound("click")}
                    className="cozy-card cozy-card-interactive flex items-center justify-center gap-2 w-full py-3.5 rounded-full text-sm font-medium text-[var(--accent)] active:scale-[0.98]"
                  >
                    <span>Zobacz wszystkie notatki ({notes.length})</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
              </section>

              {/* Prawa kolumna: Narzędzia skupienia */}
              <aside className="lg:col-span-3 flex flex-col gap-6">
                <PomodoroTimer currentTheme={currentTheme} triggerNotification={triggerNotification} />
                <div className="px-1">
                  <QuoteCard currentTheme={currentTheme} />
                </div>
                <CozyMug currentTheme={currentTheme} />
              </aside>
            </main>
          </>
        )}

        {/* Stopka */}
        <footer className="border-t border-[var(--border)]/50 mt-auto py-5 px-4 sm:px-6 text-[13px] text-[var(--text-muted)]">
          <div className="max-w-[1360px] mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-3">
            <p>© 2026 Wiedza Szyta na Miarę</p>
            <div className="flex gap-5">
              <Link href="/regulamin" className="hover:text-[var(--accent)] transition-colors">
                Regulamin
              </Link>
              <Link href="/prywatnosc" className="hover:text-[var(--accent)] transition-colors">
                Prywatność
              </Link>
              <Link href="/kontakt" className="hover:text-[var(--accent)] transition-colors">
                Kontakt
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Modale */}
      <ClimaticSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        cozyTheme={cozyTheme}
        setCozyTheme={setCozyTheme}
        user={user}
        triggerNotification={triggerNotification}
      />
      <CozyNotification notification={cozyNotification} onClose={() => setCozyNotification(null)} />
      <PersonalNotesModal
        isOpen={isPersonalNotesOpen}
        onClose={() => {
          setIsPersonalNotesOpen(false);
          setSelectedPersonalNote(null);
        }}
        currentTheme={currentTheme}
        personalNotes={personalNotes}
        setPersonalNotes={setPersonalNotes}
        triggerNotification={triggerNotification}
        selectedNote={selectedPersonalNote}
      />
      <TokenRechargeModal
        isOpen={isTokenModalOpen}
        onClose={() => setIsTokenModalOpen(false)}
        currentTheme={currentTheme}
        triggerNotification={triggerNotification}
      />
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} currentTheme={currentTheme} />
    </div>
  );
}
