"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from 'next/navigation';
import Link from 'next/link';

// Lib, Helpers & Komponenty
import { getThemeClasses, CozyTheme } from "../lib/theme";
import { playSound } from "../lib/sounds";
import { Header } from "../components/Header";
import { ConceptMindMap } from "../components/ConceptMindMap";

// Modale i powiadomienia
import { CozyNotification } from "../components/CozyNotification";
import { ClimaticSettingsModal } from "../components/ClimaticSettingsModal";
import { TokenRechargeModal } from "../components/TokenRechargeModal";
import { HelpModal } from "../components/HelpModal";
import { PersonalNotesModal } from "../components/PersonalNotesModal";


export default function MapaMysliPage() {
  const router = useRouter();

  // Theme state
// Theme state
  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");

  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCozyTheme(savedTheme);
    }
  }, []);
  
  

  // Stan profilu i sesji
  const [profile, setProfile] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Modale states
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
  const [isPersonalNotesOpen, setIsPersonalNotesOpen] = useState(false);
  const [selectedPersonalNote, setSelectedPersonalNote] = useState<any | null>(null);
  const [personalNotes, setPersonalNotes] = useState<any[]>([]);

  // System powiadomień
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

  // 1. Monitorowanie sesji
  useEffect(() => {
    async function checkInitialSession() {
      setAuthLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) setUser(session.user);
      else {
        setUser(null);
        router.push("/"); // Jeśli niezalogowany, powrót na stronę główną
      }
      setAuthLoading(false);
    }
    
    checkInitialSession();
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) setUser(session.user);
      else {
        setUser(null);
        setHasAccess(false);
        router.push("/");
      }
      setAuthLoading(false);
    });
    
    return () => subscription.unsubscribe();
  }, [router]);

  // 2. Pobieranie profilu
  useEffect(() => {
    async function fetchUserProfile() {
      if (user) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('subscription_status, essay_credits, expires_at')
          .eq('id', user.id)
          .single();
          
        if (profileData) {
          setProfile(profileData);
          const activeStatuses = ['mini', 'medium', 'premium', 'admin', 'paid'];
          const isStatusActive = activeStatuses.includes(profileData.subscription_status);
          
          let isExpired = false;
          if (profileData.expires_at) {
            const expirationTime = new Date(profileData.expires_at).getTime();
            const currentTime = new Date().getTime();
            isExpired = currentTime > expirationTime;
          }
          
          const userHasAccess = isStatusActive && !isExpired;
          setHasAccess(userHasAccess);

          // Route Guard: Jeśli profil pobrany, ale brak dostępu premium - powrót na stronę główną
          if (!userHasAccess) {
            router.push("/");
          }
        } else {
          router.push("/");
        }
      }
    }
    fetchUserProfile();
  }, [user, router]);

  // 3. Obsługa nawigacji z nagłówka
  const handlePremiumNavigation = (path: string) => {
    if (path === "/ocenianie-rozprawek" || path === "/matura-ustna" || path === "/notes" || path === "/mapa-mysli") {
      router.push(path);
    } else if (!hasAccess) {
      triggerNotification("🔒 Ta funkcja wymaga konta Premium.", "error");
    } else {
      router.push(path);
    }
  };

  const handleOpenPersonalNotes = (note?: any) => {
    if (note) setSelectedPersonalNote(note);
    else setSelectedPersonalNote(null);
    setIsPersonalNotesOpen(true);
  };

  const currentTheme = getThemeClasses(cozyTheme);

  if (authLoading) {
    return (
      <div
        data-theme={cozyTheme}
        className="min-h-dvh bg-[var(--bg)] text-[var(--text-muted)] flex items-center justify-center p-8"
      >
        <p className="text-base font-serif italic">Wczytywanie mapy myśli...</p>
      </div>
    );
  }

  return (
    <div
      data-theme={cozyTheme}
      className="relative min-h-dvh flex flex-col transition-colors duration-300 bg-[var(--bg)] text-[var(--text)] font-sans overflow-x-clip"
    >
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="relative z-10 flex flex-col min-h-dvh">
        {/* HEADER */}
        <Header
          currentTheme={currentTheme}
          user={user}
          profile={profile}
          hasAccess={hasAccess}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
          onOpenTokens={() => setIsTokenModalOpen(true)}
          onOpenPersonalNotes={handleOpenPersonalNotes}
          handlePremiumNavigation={handlePremiumNavigation}
        />

        {/* OBSZAR GŁÓWNY MAPY */}
        <main className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-6 flex-1">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              onClick={() => playSound("click")}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors bg-[var(--surface)] border border-[var(--border)]/70 hover:border-[var(--accent)]/40 px-4 py-2 rounded-full"
            >
              ← Wróć do kącika
            </Link>
          </div>

          <ConceptMindMap
            currentTheme={currentTheme}
            triggerNotification={triggerNotification}
          />
        </main>

        {/* STOPKA */}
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

      {/* MODALE DIALOGOWE */}
      <ClimaticSettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} cozyTheme={cozyTheme} setCozyTheme={setCozyTheme} user={user} triggerNotification={triggerNotification} />
      <CozyNotification notification={cozyNotification} onClose={() => setCozyNotification(null)} />
      <PersonalNotesModal isOpen={isPersonalNotesOpen} onClose={() => { setIsPersonalNotesOpen(false); setSelectedPersonalNote(null); }} currentTheme={currentTheme} personalNotes={personalNotes} setPersonalNotes={setPersonalNotes} triggerNotification={triggerNotification} selectedNote={selectedPersonalNote} />
      <TokenRechargeModal isOpen={isTokenModalOpen} onClose={() => setIsTokenModalOpen(false)} currentTheme={currentTheme} triggerNotification={triggerNotification} />
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} currentTheme={currentTheme} />
    </div>
  );
}