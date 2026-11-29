// components/Header.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";
import { useRouter, usePathname } from "next/navigation";
import { ThemeClasses } from "../lib/theme";
import { useLofi } from "../context/LofiContext";

interface HeaderProps {
  currentTheme: ThemeClasses;
  user: any;
  profile: any;
  hasAccess: boolean;
  onOpenSettings: (tab?: "climate" | "account" | "goal") => void;
  onOpenHelp: () => void;
  onOpenTokens: () => void;
  onOpenPersonalNotes: () => void;
  handlePremiumNavigation: (path: string) => void;
}

export function Header({
  user,
  profile,
  hasAccess,
  onOpenSettings,
  onOpenHelp,
  onOpenTokens,
  onOpenPersonalNotes,
  handlePremiumNavigation,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isNavMenuOpen, setIsNavMenuOpen] = useState(false);
  const navMenuRef = useRef<HTMLDivElement>(null);

  const {
    lofiActive,
    currentTrackIndex,
    lofiVolume,
    lofiTracks,
    toggleLofi,
    handleNextTrack,
    handlePrevTrack,
    handleVolumeChange,
  } = useLofi();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navMenuRef.current && !navMenuRef.current.contains(event.target as Node)) {
        setIsNavMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("Wylogowanie pominięte:", err);
    } finally {
      router.refresh();
      window.location.reload();
    }
  };

  const handleLogoClick = (e: React.MouseEvent) => {
    if (pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)]/50 cozy-header-glass transition-colors duration-300">
      <div className="px-4 sm:px-6 py-3 flex flex-col lg:flex-row items-center justify-between gap-3 w-full mx-auto max-w-[1360px]">
        {/* Strefa lewa: logo + nawigacja */}
        <div className="flex items-center justify-between w-full lg:w-auto gap-5">
          <Link
            href="/"
            onClick={handleLogoClick}
            className="flex items-baseline gap-2 select-none shrink-0 group cursor-pointer"
          >
            <span className="text-lg sm:text-xl font-serif font-medium tracking-tight text-[var(--text)] group-hover:text-[var(--accent)] transition-colors duration-200">
              <span className="hidden sm:inline">Wiedza Szyta na Miarę</span>
              <span className="inline sm:hidden">WSnM</span>
            </span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="relative" ref={navMenuRef}>
              <button
                onClick={() => setIsNavMenuOpen(!isNavMenuOpen)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/70 hover:border-[var(--accent)]/40 active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text)] cursor-pointer"
              >
                <span>Menu</span>
                <svg
                  className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 ${isNavMenuOpen ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {isNavMenuOpen && (
                <div className="cozy-glass cozy-dropdown-in fixed left-4 right-4 top-[58px] sm:absolute sm:left-0 sm:right-auto sm:top-auto sm:mt-2.5 sm:w-64 p-2 rounded-[20px] z-50 flex flex-col gap-0.5 !bg-[var(--surface)]/95">
                  <div className="px-3 py-1.5 text-[13px] font-medium text-[var(--text-muted)]">
                    Materiały
                  </div>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handlePremiumNavigation("/notes");
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Wszystkie notatki</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handlePremiumNavigation("/postepy");
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Moje postępy</span>
                    {!hasAccess && <span className="text-[13px] text-[var(--text-muted)]">Premium</span>}
                  </button>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handlePremiumNavigation("/fiszki");
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Fiszki</span>
                    {!hasAccess && <span className="text-[13px] text-[var(--text-muted)]">Premium</span>}
                  </button>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handlePremiumNavigation("/mapa-mysli");
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Mapa myśli</span>
                    {!hasAccess && <span className="text-[13px] text-[var(--text-muted)]">Premium</span>}
                  </button>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      onOpenPersonalNotes();
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Zapisane cytaty</span>
                  </button>

                  <div className="border-t border-[var(--border)]/60 my-1.5" />

                  <div className="px-3 py-1.5 text-[13px] font-medium text-[var(--text-muted)]">
                    Asystenci AI
                  </div>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handlePremiumNavigation("/ocenianie-rozprawek");
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Edytor rozprawek</span>
                    <span className="text-[13px] text-[var(--accent)]">1 tok.</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsNavMenuOpen(false);
                      handlePremiumNavigation("/matura-ustna");
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] active:scale-[0.98] transition-all duration-200 text-left w-full cursor-pointer"
                  >
                    <span>Matura ustna</span>
                    <span className="text-[13px] text-[var(--accent)]">3 tok.</span>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                if (typeof window !== "undefined") {
                  (window as any).__TARGET_SETTINGS_TAB = "climate";
                }
                onOpenSettings("climate");
              }}
              className="px-3 py-1.5 rounded-full hover:bg-[var(--surface)] active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              title="Ustawienia i motyw"
            >
              Ustawienia
            </button>

            <button
              onClick={onOpenHelp}
              className="px-3 py-1.5 rounded-full hover:bg-[var(--surface)] active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              title="Przewodnik po platformie"
            >
              Przewodnik
            </button>
          </div>
        </div>

        {/* Strefa prawa: Vinyl Lo-Fi widget + konto */}
        <div className="flex items-center justify-between lg:justify-end w-full lg:w-auto gap-3 border-t lg:border-t-0 border-[var(--border)]/50 pt-2.5 lg:pt-0">
          {/* Vinyl / Cassette Lo-Fi Player */}
          <div className="flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/65 shadow-sm select-none">
            {/* Spinning vinyl icon */}
            <svg
              className={`w-6 h-6 shrink-0 ${lofiActive ? "vinyl-spinning" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10.5" fill="#181411" stroke="var(--border)" strokeWidth="1" />
              <circle cx="12" cy="12" r="7.5" stroke="var(--text-muted)" strokeOpacity="0.22" strokeWidth="0.75" />
              <circle cx="12" cy="12" r="5" stroke="var(--text-muted)" strokeOpacity="0.18" strokeWidth="0.75" />
              <circle cx="12" cy="12" r="3.2" fill="var(--accent)" />
              <circle cx="12" cy="12" r="1" fill="#1c1815" />
            </svg>

            <button
              onClick={handlePrevTrack}
              className="text-[var(--text-muted)] hover:text-[var(--text)] p-1 rounded-full active:scale-[0.95] transition-colors duration-200 cursor-pointer"
              title="Poprzedni utwór"
              aria-label="Poprzedni utwór"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <button
              onClick={toggleLofi}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all duration-200 active:scale-[0.98] text-[13px] font-medium cursor-pointer ${
                lofiActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text)] hover:bg-[var(--surface-2)]"
              }`}
              aria-label={lofiActive ? "Wstrzymaj muzykę lofi" : "Odtwórz muzykę lofi"}
            >
              {lofiActive ? (
                <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8 5.14v14l11-7-11-7z" />
                </svg>
              )}
              <span className="truncate max-w-[96px] md:max-w-[130px]">
                {lofiTracks[currentTrackIndex].name}
              </span>
              <span className="inline-flex items-end gap-[2px] h-3 ml-0.5" aria-hidden="true">
                <span className={`w-[2px] rounded-full bg-current transition-all duration-300 ${lofiActive ? "lofi-eq-1 h-3" : "h-1 opacity-40"}`} />
                <span className={`w-[2px] rounded-full bg-current transition-all duration-300 ${lofiActive ? "lofi-eq-2 h-3" : "h-1.5 opacity-40"}`} />
                <span className={`w-[2px] rounded-full bg-current transition-all duration-300 ${lofiActive ? "lofi-eq-3 h-3" : "h-1 opacity-40"}`} />
              </span>
            </button>

            <button
              onClick={handleNextTrack}
              className="text-[var(--text-muted)] hover:text-[var(--text)] p-1 rounded-full active:scale-[0.95] transition-colors duration-200 cursor-pointer"
              title="Następny utwór"
              aria-label="Następny utwór"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <div className="hidden md:flex items-center ml-1 border-l border-[var(--border)]/70 pl-2">
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={lofiVolume}
                onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                aria-label="Głośność muzyki w tle"
                className="w-14 h-1 rounded-full cursor-pointer accent-[var(--accent)]"
              />
            </div>
          </div>

          {/* Konto użytkownika */}
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                onClick={onOpenTokens}
                className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/65 hover:border-[var(--accent)]/50 active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--accent)] cursor-pointer"
                title="Twoje tokeny AI. Kliknij, aby doładować."
              >
                {profile?.essay_credits ?? 0} tok.
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      (window as any).__TARGET_SETTINGS_TAB = "account";
                    }
                    onOpenSettings("account");
                  }}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-[13px] rounded-full bg-[var(--surface)] border border-[var(--border)]/65 hover:border-[var(--accent)]/40 text-[var(--text)] active:scale-[0.98] transition-all duration-200 cursor-pointer select-none"
                  title="Zarządzaj kontem"
                >
                  <span className="font-medium">{user.email.split("@")[0]}</span>
                  <span className="text-[var(--text-muted)]">
                    ·{" "}
                    {!hasAccess
                      ? "Darmowy"
                      : profile?.subscription_status
                        ? profile.subscription_status.charAt(0).toUpperCase() +
                          profile.subscription_status.slice(1)
                        : "Premium"}
                  </span>
                </button>

                <button
                  onClick={handleSignOut}
                  className="px-3 py-1.5 rounded-full text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] active:scale-[0.98] transition-all duration-200 whitespace-nowrap cursor-pointer"
                >
                  Wyloguj
                </button>
              </div>
            ) : (
              <span className="hidden sm:inline-block px-3 py-1 text-[13px] rounded-full bg-[var(--surface)] border border-[var(--border)]/65 text-[var(--text-muted)]">
                Gość
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
