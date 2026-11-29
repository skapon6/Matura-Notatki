// app/components/HelpModal.tsx
"use client";

import React, { useState } from "react";
import { playSound } from "../lib/sounds";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: any;
}

type SectionType = "general" | "progress" | "essay" | "oral" | "flashcards" | "quotes" | "pricing";

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose, currentTheme }) => {
  const [activeSection, setActiveSection] = useState<SectionType | null>("general");

  if (!isOpen) return null;

  const toggleSection = (section: SectionType) => {
    playSound("click");
    setActiveSection(activeSection === section ? null : section);
  };

  const sections: { id: SectionType; title: string; content: React.ReactNode }[] = [
    {
      id: "general",
      title: "O co chodzi w Kąciku Wiedzy?",
      content: (
        <>
          <p>
            Witaj w swoim <strong className="text-[var(--text)] font-medium">maturalnym kąciku spokoju</strong>. Ta platforma została zaprojektowana tak, abyś mógł uczyć się do matury z <strong className="text-[var(--text)] font-medium">języka polskiego</strong> bez zbędnego stresu.
          </p>
          <p>
            W panelu ustawień możesz dostosować klimat wizualny (Ciepła Biblioteka, Deszczowy Dzień lub Przytulny Kominek), a wbudowany odtwarzacz pozwoli Ci włączyć uspokajającą muzykę Lo-Fi ułatwiającą pełne skupienie.
          </p>
        </>
      ),
    },
    {
      id: "progress",
      title: "Śledzenie postępów i notatki",
      content: (
        <>
          <p>
            W zakładce <strong className="text-[var(--text)] font-medium">Wszystkie Notatki</strong> przy każdej karcie znajdziesz przycisk <strong className="text-[var(--text)] font-medium">„Oznacz”</strong>. Pozwala to na łatwe odfiltrowanie materiałów, których jeszcze nie powtarzałeś (użyj filtrów: Przeczytane / Do nauki).
          </p>
          <p>
            Swoje globalne statystyki znajdziesz wchodząc w <strong className="text-[var(--text)] font-medium">Moje Postępy</strong>.
          </p>
          <div className="p-3.5 rounded-[14px] bg-[var(--surface)] border border-[var(--border)]/60 text-[13px] leading-[1.6] text-[var(--text-muted)]">
            <strong className="text-[var(--text)] font-medium">Ważne:</strong> Twój łączny czas nauki ze stopera Pomodoro zapisywany jest lokalnie w pamięci przeglądarki. Status przeczytanych notatek, opanowane fiszki, oceny AI oraz zapisane cytaty są synchronizowane w chmurze z Twoim kontem.
          </div>
        </>
      ),
    },
    {
      id: "essay",
      title: "Edytor Rozprawek AI (1 token)",
      content: (
        <>
          <p>
            Wklej temat i treść swojej rozprawki, a wirtualny egzaminator sprawdzi ją i wystawi ocenę punktową w oparciu o oficjalny klucz CKE.
          </p>
          <p>
            <strong className="text-[var(--text)] font-medium">Technologia Anthropic Claude:</strong> moduł analizuje tekst pod kątem merytorycznym, rzeczowym, kompozycyjnym i językowym.
          </p>
          <p>
            W zakładce podglądu zobaczysz swój tekst z podkreśleniami — wystarczy najechać kursorem na zaznaczony fragment, aby przeczytać wyjaśnienie i poprawną formę.
          </p>
        </>
      ),
    },
    {
      id: "oral",
      title: "Symulator Matury Ustnej (2–3 tokeny)",
      content: (
        <>
          <p>
            Przećwicz egzamin ustny w spokojnych warunkach. Wylosuj zestaw (pytanie jawne o lekturę oraz pytanie niejawne o dołączony obraz lub tekst).
          </p>
          <p>
            <strong className="text-[var(--text)] font-medium">Zakres treningu:</strong> możesz ćwiczyć cały zestaw (oba zadania — 3 tokeny) lub skupić się wyłącznie na jednym zadaniu (2 tokeny).
          </p>
          <p>
            Przygotuj notatki na brudnopisie, wygłoś odpowiedź do mikrofonu (lub wpisz ją), a wirtualna komisja wystawi protokół punktowy i zada pytania dopytujące.
          </p>
        </>
      ),
    },
    {
      id: "flashcards",
      title: "Szybkie Fiszki i wyszukiwanie lektur",
      content: (
        <>
          <p>
            Szybka powtórka najważniejszych faktów, cech bohaterów i epok. Kliknij kartę, aby ją obrócić i poznać odpowiedź.
          </p>
          <p>
            <strong className="text-[var(--text)] font-medium">Filtrowanie:</strong> kliknij pole wyboru nad fiszką i wyszukaj konkretną lekturę lub epokę (np. „Lalka” lub „Antyk”). Oznaczaj opanowane karty, aby powtarzać tylko trudniejszy materiał.
          </p>
        </>
      ),
    },
    {
      id: "quotes",
      title: "Zapisane cytaty (limit 100)",
      content: (
        <>
          <p>
            Zaznacz ważny fragment tekstu bezpośrednio w notatce i zapisz go do podręcznego zeszytu na stronie głównej.
          </p>
          <p className="border-l-2 border-[var(--accent)]/40 pl-3 text-[var(--text-muted)]">
            Możesz przechować do 100 cytatów (od 5 do 400 znaków), aby zachować porządek i samą esencję do rozprawki.
          </p>
        </>
      ),
    },
    {
      id: "pricing",
      title: "Tokeny, pakiety i opłaty",
      content: (
        <>
          <p>
            Pakiety dostępu (Mini, Medium, Premium) odblokowują bazę notatek, fiszki i mapę myśli oraz zawierają tokeny AI na start. W dowolnym momencie możesz dokupić dodatkowe paczki tokenów.
          </p>
          <div className="p-4 rounded-[14px] bg-[var(--surface)] border border-[var(--border)]/60 flex flex-col gap-2 text-[13px]">
            <div className="flex justify-between gap-3 pb-1.5 border-b border-[var(--border)]/45">
              <span className="text-[var(--text-muted)]">Ocena wypracowania AI</span>
              <span className="text-[var(--accent)] font-medium shrink-0">1 token</span>
            </div>
            <div className="flex justify-between gap-3 pb-1.5 border-b border-[var(--border)]/45">
              <span className="text-[var(--text-muted)]">Przykładowa rozprawka AI</span>
              <span className="text-[var(--accent)] font-medium shrink-0">1 token</span>
            </div>
            <div className="flex justify-between gap-3 pb-1.5 border-b border-[var(--border)]/45">
              <span className="text-[var(--text-muted)]">Matura ustna (1 zadanie)</span>
              <span className="text-[var(--accent)] font-medium shrink-0">2 tokeny</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--text-muted)]">Pełna matura ustna (oba zadania)</span>
              <span className="text-[var(--accent)] font-medium shrink-0">3 tokeny</span>
            </div>
          </div>
          <p>
            <strong className="text-[var(--text)] font-medium">Zasada ważności:</strong> zakupione tokeny nie wygasają tak długo, jak posiadasz aktywne konto.
          </p>
        </>
      ),
    },
  ];

  return (
    <div
      className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Przewodnik Pomocy"
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="cozy-card relative w-full max-w-xl rounded-[24px] flex flex-col max-h-[86vh] overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-[var(--border)]/60 flex items-center justify-between shrink-0 gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-serif font-medium text-[var(--text)] truncate">
              Przewodnik Pomocy
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5 truncate">
              Jak krok po kroku korzystać z kącika nauki
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Zamknij"
            className="p-2 rounded-full hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors shrink-0 cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Zawartość przewodnika */}
        <div className="p-6 overflow-y-auto scroll-region flex-1 flex flex-col gap-2.5">
          {sections.map((sec) => {
            const isOpenSec = activeSection === sec.id;
            return (
              <div
                key={sec.id}
                className={`rounded-[16px] border transition-colors duration-200 overflow-hidden shrink-0 ${
                  isOpenSec
                    ? "border-[var(--accent)]/40 bg-[var(--surface-2)]"
                    : "border-[var(--border)]/60 bg-[var(--surface-2)]/50 hover:bg-[var(--surface-2)]"
                }`}
              >
                <button
                  onClick={() => toggleSection(sec.id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left gap-3 cursor-pointer"
                >
                  <span className="text-[14px] font-medium text-[var(--text)] font-serif">
                    {sec.title}
                  </span>
                  <svg
                    className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform duration-200 ${
                      isOpenSec ? "rotate-180 text-[var(--accent)]" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {isOpenSec && (
                  <div className="px-4 pb-4 pt-1 border-t border-[var(--border)]/45 text-[13px] text-[var(--text-muted)] leading-[1.65] space-y-2.5">
                    {sec.content}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer modalu */}
        <div className="px-6 py-3.5 border-t border-[var(--border)]/60 text-center text-[13px] text-[var(--text-muted)] shrink-0">
          Wiedza Szyta na Miarę · Matura 2026/2027
        </div>
      </div>
    </div>
  );
};