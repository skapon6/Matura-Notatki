"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";
import { playSound } from "../lib/sounds";
import { useLofi } from "../context/LofiContext";
import { getThemeClasses, CozyTheme } from "../lib/theme";

// Pomocnicza funkcja do upiększania slugów notatek na czytelne tytuły lektur
const prettifySlug = (slug: string) => {
  if (!slug) return "";
  
  // 1. Bezpośrednie mapowanie dla najczęstszych lektur i ich części
  const preMapped: Record<string, string> = {
    "lalka": "Lalka",
    "wesele": "Wesele",
    "kordian": "Kordian",
    "pan-tadeusz": "Pan Tadeusz",
    "dziady-ii": "Dziady cz. II",
    "dziady-iii": "Dziady cz. III",
    "dziady-cz-ii": "Dziady cz. II",
    "dziady-cz-iii": "Dziady cz. III",
    "dziady-cz-iv": "Dziady cz. IV",
    "makbet": "Makbet",
    "skapiec": "Skąpiec",
    "dzuma": "Dżuma",
    "rok-1984": "Rok 1984"
  };

  const normalized = slug.toLowerCase().trim();
  if (preMapped[normalized]) return preMapped[normalized];

  // 2. Dynamiczny fallback z obsługą liczb rzymskich i spójnika "i"
  return slug
    .split("-")
    .map((word, index) => {
      const lower = word.toLowerCase();
      
      // Spójnik "i" pozostawiamy małą literą (np. "Jawa i sen"), chyba że to pierwsze słowo
      if (lower === "i" && index > 0) {
        return "i";
      }
      
      // Jeżeli słowo składa się wyłącznie ze znaków rzymskich (i, v, x), zapisujemy je w całości wersalikami
      if (/^[ivx]+$/.test(lower)) {
        return lower.toUpperCase();
      }
      
      // Domyślna kapitalizacja (pierwsza litera wielka)
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
};

export default function FiszkiPage() {
  const router = useRouter();
  
  // 1. Jeden główny stan dla motywu
  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");
  
  // 2. Wyliczamy klasy CSS dynamicznie (bez osobnego stanu!)
  const currentTheme = getThemeClasses(cozyTheme);
  
  // 3. Wczytujemy zapisany motyw z pamięci przy wejściu na stronę
  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCozyTheme(savedTheme);
    }
  }, []);

  // Globalny odtwarzacz Lo-Fi
  const {
    lofiActive,
    currentTrackIndex,
    lofiVolume,
    lofiTracks,
    toggleLofi,
    handleNextTrack,
    handlePrevTrack,
    handleVolumeChange
  } = useLofi();

  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Dynamiczna lista fiszek pobrana z bazy Supabase
  const [flashcards, setFlashcards] = useState<any[]>([]);
  
  // Stan przechowywania postępów z bazy danych
  const [progress, setProgress] = useState<Record<string, "mastered" | "learning">>({});
  
  // Filtrowanie fiszek po stanie nauki: 'all' (gra) | 'learning' (lista do nauki) | 'mastered' (lista opanowane)
  const [filter, setFilter] = useState<"all" | "learning" | "mastered">("all");
  
  // Dynamiczne filtry kategorii (np. 'Wszystkie', 'Pozytywizm', 'Lalka')
  const [selectedCategory, setSelectedCategory] = useState<string>("Wszystkie");
  const [availableCategories, setAvailableCategories] = useState<string[]>(["Wszystkie"]);
  
  // Stany dla rozwijanego, szukanego dropdownu (Combobox)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [categorySearchQuery, setCategorySearchQuery] = useState("");

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Kierunek animacji Swipe ('left' lub 'right')
  const [swipeDirection, setSwipeDirection] = useState<"left" | "right" | null>(null);

  // Monitorowanie sesji oraz pobieranie danych + ZABEZPIECZENIE PREMIUM
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        // 1. Sprawdzamy sesję użytkownika
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session?.user) {
          router.push("/"); // Brak sesji -> powrót na główną
          return;
        }

        // 2. Pobieramy status premium z bazy danych
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("subscription_status, expires_at")
          .eq("id", session.user.id)
          .single();

        if (profileError || !profileData) {
          router.push("/");
          return;
        }

        const activeStatuses = ['mini', 'medium', 'premium', 'admin', 'paid'];
        const isStatusActive = activeStatuses.includes(profileData.subscription_status);
        
        let isExpired = false;
        if (profileData.expires_at) {
          const expirationTime = new Date(profileData.expires_at).getTime();
          const currentTime = new Date().getTime();
          isExpired = currentTime > expirationTime;
        }

        const hasPremiumAccess = isStatusActive && !isExpired;

        // 3. Sprawdzamy, czy użytkownik ma uprawnienia Premium
        if (!hasPremiumAccess) {
          router.push("/"); // Brak premium -> powrót na główną
          return;
        }

        setUser(session.user);

        // 4. Pobieramy fiszki
        const { data: cardsData, error: cardsError } = await supabase
          .from("flashcards")
          .select("*")
          .order("id", { ascending: true });

        if (!cardsError && cardsData) {
          const mappedCards = cardsData.map((row) => ({
            id: row.id.toString(),
            category: row.era || "Inne",
            note_slug: row.note_slug || null,
            note_title: row.note_slug ? prettifySlug(row.note_slug) : null,
            question: row.front,
            answer: row.back,
          }));
          setFlashcards(mappedCards);

          // Ekstrakcja unikalnych Epok (era) oraz Lektur (note_slug)
          const eras = Array.from(new Set(mappedCards.map(c => c.category).filter(Boolean)));
          const lectures = Array.from(new Set(mappedCards.map(c => c.note_title).filter(Boolean)));
          
          // Łączymy w jedną listę kategorii filtrów
          setAvailableCategories(["Wszystkie", ...eras.sort(), ...lectures.sort()]);
        }

        // 5. Pobieramy postępy fiszek
        const { data: progressData, error: progressError } = await supabase
          .from("flashcard_progress")
          .select("flashcard_id, status")
          .eq("user_id", session.user.id);
            
        if (!progressError && progressData) {
          const progressMap: Record<string, "mastered" | "learning"> = {};
          progressData.forEach((row) => {
            progressMap[row.flashcard_id] = row.status as "mastered" | "learning";
          });
          setProgress(progressMap);
        }
      } catch (err) {
        console.error("Błąd weryfikacji i pobierania danych:", err);
        router.push("/");
      } finally {
        setLoading(false);
      }
    }
    
    fetchData();
  }, [router]);

  // Filtrowanie fiszek na podstawie wybranego statusu nauki ORAZ wybranej lektury/epoki
  const filteredCards = flashcards.filter((card) => {
    // A. Filtrowanie po stanie nauki
    const cardStatus = progress[card.id];
    if (filter === "mastered" && cardStatus !== "mastered") return false;
    if (filter === "learning" && cardStatus === "mastered") return false;

    // B. Filtrowanie po wybranej epoce lub lekturze
    if (selectedCategory !== "Wszystkie") {
      const matchesEra = card.category === selectedCategory;
      const matchesLecture = card.note_title === selectedCategory;
      if (!matchesEra && !matchesLecture) return false;
    }

    return true; 
  });

  // Reset indeksu przy zmianie jakichkolwiek filtrów
  useEffect(() => {
    setCurrentIndex(0);
    setIsFlipped(false);
    setSwipeDirection(null);
  }, [filter, selectedCategory]);

  const safeCurrentIndex = currentIndex >= filteredCards.length ? 0 : currentIndex;
  const activeCard = filteredCards[safeCurrentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    if (filteredCards.length > 0) {
      setCurrentIndex((prev) => (prev + 1) % filteredCards.length);
    }
  };

  const handlePrev = () => {
    setIsFlipped(false);
    if (filteredCards.length > 0) {
      setCurrentIndex((prev) => (prev - 1 + filteredCards.length) % filteredCards.length);
    }
  };

  // OBSŁUGA DLA TRYBU GRY (Z animacją swipe i dźwiękiem)
  const handleMarkStatusGame = async (cardId: string, status: "mastered" | "learning") => {
    if (!user || !cardId) return;

    if (status === "mastered") {
      setSwipeDirection("right");
      playSound("success");
    } else {
      setSwipeDirection("left");
      playSound("error");
    }

    setProgress((prev) => ({
      ...prev,
      [cardId]: status,
    }));

    try {
      await supabase
        .from("flashcard_progress")
        .upsert({
          user_id: user.id,
          flashcard_id: cardId,
          status: status,
          updated_at: new Date().toISOString()
        }, {
          onConflict: "user_id,flashcard_id"
        });
    } catch (err) {
      console.error("Błąd zapisu postępu:", err);
    }

    setTimeout(() => {
      setIsFlipped(false);
      setSwipeDirection(null);
      if (filteredCards.length > 1) {
        setCurrentIndex((prev) => (prev + 1) % filteredCards.length);
      }
    }, 250);
  };

  // OBSŁUGA DLA TRYBU LISTY
  const handleMarkStatusList = async (cardId: string, status: "mastered" | "learning") => {
    if (!user || !cardId) return;

    if (status === "mastered") {
      playSound("success");
    } else {
      playSound("error");
    }

    setProgress((prev) => ({
      ...prev,
      [cardId]: status,
    }));

    try {
      await supabase
        .from("flashcard_progress")
        .upsert({
          user_id: user.id,
          flashcard_id: cardId,
          status: status,
          updated_at: new Date().toISOString()
        }, {
          onConflict: "user_id,flashcard_id"
        });
    } catch (err) {
      console.error("Błąd zapisu postępu na liście:", err);
    }
  };

  // Liczenie statystyk na podstawie wszystkich fiszek
  const masteredCount = flashcards.filter(card => progress[card.id] === "mastered").length;
  const learningCount = flashcards.length - masteredCount;

  // Filtrowanie kategorii na liście rozwijanej wyszukiwania
  const filteredCategoriesList = availableCategories.filter((cat) =>
    cat.toLowerCase().includes(categorySearchQuery.toLowerCase())
  );

  // --- ZMODYFIKOWANA LOGIKA KROPEK (PAGINACJA PRZEDZIAŁOWA) ---
  const totalDots = 7; // Wyświetlamy maksymalnie 7 kropek w jednym widoku
  const currentChunk = Math.floor(safeCurrentIndex / totalDots);
  const startIdx = currentChunk * totalDots;
  const endIdx = Math.min(filteredCards.length, startIdx + totalDots);
  
  const visibleDots = filteredCards.slice(startIdx, endIdx);

  if (loading) {
    return (
      <div
        data-theme={cozyTheme}
        className="min-h-dvh bg-[var(--bg)] text-[var(--text-muted)] flex items-center justify-center p-8"
      >
        <p className="text-base font-serif italic">Weryfikacja dostępu do strefy fiszek...</p>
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

      <style
        dangerouslySetInnerHTML={{
          __html: `
            .perspective-1000 { perspective: 1000px; }
            .transform-style-3d { transform-style: preserve-3d; }
            .backface-hidden { backface-visibility: hidden; }
            .rotate-y-180 { transform: rotateY(180deg); }
          `,
        }}
      />

      {isDropdownOpen && (
        <div className="fixed inset-0 z-30" onClick={() => setIsDropdownOpen(false)} />
      )}

      <div className="relative z-10 flex flex-col min-h-dvh">
        {/* HEADER SECTION */}
        <header className="sticky top-0 z-40 border-b border-[var(--border)]/60 bg-[var(--bg)]/95 backdrop-blur-md shadow-[0_6px_24px_rgba(10,7,5,0.35)] transition-colors duration-300">
          <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex w-full md:w-auto items-center justify-between md:justify-start gap-3">
              <button
                onClick={() => router.push("/")}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/70 hover:border-[var(--accent)]/40 active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                ← Wróć do kącika
              </button>
              <h1 className="md:hidden text-lg font-serif font-medium text-[var(--text)]">
                Fiszki
              </h1>
            </div>

            <h1 className="hidden md:block text-xl font-serif font-medium tracking-tight text-[var(--text)] select-none">
              Szybkie Fiszki Maturalne
            </h1>

            {/* Vinyl Lo-Fi widget */}
            <div className="flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/65 shadow-sm select-none">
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
                type="button"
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
                type="button"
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
                <span className="truncate max-w-[100px] md:max-w-[130px]">
                  {lofiTracks[currentTrackIndex].name}
                </span>
              </button>

              <button
                type="button"
                onClick={handleNextTrack}
                className="text-[var(--text-muted)] hover:text-[var(--text)] p-1 rounded-full active:scale-[0.95] transition-colors duration-200 cursor-pointer"
                title="Następny utwór"
                aria-label="Następny utwór"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>

              <div className="hidden sm:flex items-center ml-1 border-l border-[var(--border)]/70 pl-2">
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
          </div>
        </header>

        {/* RENDEROWANIE ZAWARTOŚCI */}
        <main className="max-w-2xl mx-auto w-full px-4 sm:px-6 py-7 flex flex-col items-center justify-center flex-1">
          {/* PANEL FILTROWANIA I STATYSTYK */}
          <div className="cozy-card w-full flex flex-wrap items-center justify-between gap-2 mb-4 p-2.5 rounded-[18px] relative z-20">
            <div className="flex gap-1.5 flex-wrap">
              {(["all", "learning", "mastered"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={`text-[13px] px-3.5 py-1.5 rounded-full font-medium transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                    filter === tab
                      ? "bg-[var(--accent)] text-[var(--bg)] font-semibold shadow-[var(--shadow-pill-active)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  {tab === "all" && "Wszystkie"}
                  {tab === "learning" && `Do nauki (${learningCount})`}
                  {tab === "mastered" && `Opanowane (${masteredCount})`}
                </button>
              ))}
            </div>

            <span className="text-[13px] text-[var(--text-muted)] pr-2 select-none">
              Matura 2026
            </span>
          </div>

          {/* FILTR EPOK I LEKTUR */}
          <div className="cozy-card w-full flex flex-col gap-2 mb-6 p-4 rounded-[20px] relative z-40">
            <span className="text-[13px] text-[var(--text-muted)] px-1 select-none">
              Filtruj po epoce lub lekturze
            </span>

            <div className="relative">
              <button
                onClick={() => {
                  playSound("click");
                  setIsDropdownOpen(!isDropdownOpen);
                }}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-[14px] border border-[var(--border)]/70 bg-[var(--surface-2)] hover:border-[var(--accent)]/40 text-[var(--text)] transition-colors duration-200 text-sm font-medium cursor-pointer"
              >
                <span>
                  {selectedCategory === "Wszystkie" ? "Wszystkie epoki i lektury" : selectedCategory}
                </span>
                <span className="text-[13px] text-[var(--text-muted)] select-none">Zmień ▾</span>
              </button>

              {isDropdownOpen && (
                <div className="cozy-card absolute top-full left-0 right-0 mt-2 p-2.5 rounded-[18px] flex flex-col gap-2 max-h-64 overflow-hidden z-40">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Wpisz lekturę lub epokę (np. Lalka, Antyk)..."
                      value={categorySearchQuery}
                      onChange={(e) => setCategorySearchQuery(e.target.value)}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[12px] py-2 pl-9 pr-3 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--accent)]"
                      autoFocus
                    />
                    <svg className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>

                  <div className="flex flex-col gap-1 overflow-y-auto scroll-region pr-1">
                    {filteredCategoriesList.length > 0 ? (
                      filteredCategoriesList.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => {
                            playSound("click");
                            setSelectedCategory(cat);
                            setCategorySearchQuery("");
                            setIsDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-[10px] text-[13px] transition-colors cursor-pointer ${
                            selectedCategory === cat
                              ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                              : "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                          }`}
                        >
                          {cat === "Wszystkie" ? "Wszystkie epoki i lektury" : cat}
                        </button>
                      ))
                    ) : (
                      <div className="text-center py-4 text-[13px] text-[var(--text-muted)]">
                        Brak wyników dla „{categorySearchQuery}”
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <div className="cozy-card text-center py-14 px-6 rounded-[24px] w-full">
              <p className="font-hand text-2xl text-[var(--text)]">Brak fiszek w tej kategorii.</p>
              <p className="text-[13px] text-[var(--text-muted)] mt-2 leading-[1.65] max-w-md mx-auto">
                {filter === "mastered"
                  ? "Nie oznaczyłeś jeszcze żadnej fiszki z tej grupy jako opanowanej."
                  : "Świetnie — opanowałeś już wszystkie dostępne fiszki w wybranej kategorii."}
              </p>
            </div>
          ) : filter === "all" ? (
            /* TRYB GRY */
            <div className="w-full flex flex-col gap-5 select-none relative z-10">
              <div
                onClick={() => {
                  if (!swipeDirection) {
                    playSound("click");
                    setIsFlipped(!isFlipped);
                  }
                }}
                className={`perspective-1000 w-full h-[390px] cursor-pointer transition-all duration-300 ease-out transform ${
                  swipeDirection === "left"
                    ? "translate-x-[-140%] rotate-[-12deg] opacity-0"
                    : swipeDirection === "right"
                      ? "translate-x-[140%] rotate-[12deg] opacity-0"
                      : "translate-x-0 rotate-0 opacity-100"
                }`}
              >
                <div className={`relative w-full h-full duration-500 transform-style-3d ${isFlipped ? "rotate-y-180" : ""}`}>
                  {/* STRONA A: PYTANIE */}
                  <div
                    className={`cozy-card absolute inset-0 w-full h-full rounded-[24px] p-7 sm:p-8 flex flex-col justify-between backface-hidden ${
                      swipeDirection === "left"
                        ? "!border-[var(--danger)]"
                        : swipeDirection === "right"
                          ? "!border-[var(--accent-2)]"
                          : ""
                    }`}
                  >
                    <div className="flex justify-between items-center gap-3 text-[13px]">
                      <span className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                        {activeCard?.category}
                        {activeCard?.note_title ? ` · ${activeCard.note_title}` : ""}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                        {safeCurrentIndex + 1} / {filteredCards.length}
                      </span>
                    </div>

                    <div className="text-center my-auto px-2">
                      <h2 className="text-2xl sm:text-[26px] font-serif font-medium text-[var(--text)] leading-snug">
                        {activeCard?.question}
                      </h2>
                    </div>

                    <p className="text-center text-[13px] text-[var(--text-muted)]">
                      Kliknij kartę, aby poznać odpowiedź
                    </p>
                  </div>

                  {/* STRONA B: ODPOWIEDŹ */}
                  <div
                    className={`cozy-card absolute inset-0 w-full h-full rounded-[24px] p-7 sm:p-8 flex flex-col justify-between backface-hidden rotate-y-180 ${
                      swipeDirection === "left"
                        ? "!border-[var(--danger)]"
                        : swipeDirection === "right"
                          ? "!border-[var(--accent-2)]"
                          : "!border-[var(--accent)]/40"
                    }`}
                  >
                    <div className="flex justify-between items-center text-[13px]">
                      <span className="px-3 py-1 rounded-full bg-[var(--accent-2-soft)] text-[var(--accent-2)] font-medium">
                        Odpowiedź
                      </span>
                      <span className="text-[var(--text-muted)]">{activeCard?.category}</span>
                    </div>

                    <div className="my-auto overflow-y-auto scroll-region max-h-56 pr-1">
                      <p className="text-base sm:text-lg text-[var(--text)] leading-[1.7] font-serif select-text">
                        {activeCard?.answer}
                      </p>
                    </div>

                    <p className="text-center text-[13px] text-[var(--text-muted)]">
                      Kliknij kartę, aby wrócić do pytania
                    </p>
                  </div>
                </div>
              </div>

              {/* PRZYCISKI OCENY */}
              <div className="grid grid-cols-2 gap-3.5 w-full">
                <button
                  onClick={() => handleMarkStatusGame(activeCard?.id, "learning")}
                  disabled={!!swipeDirection}
                  className="py-3 px-5 rounded-full text-sm font-semibold border border-[var(--danger)]/45 bg-[var(--danger-soft)] hover:bg-[var(--danger)]/25 text-[var(--danger)] transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  Jeszcze nie znam
                </button>
                <button
                  onClick={() => handleMarkStatusGame(activeCard?.id, "mastered")}
                  disabled={!!swipeDirection}
                  className="py-3 px-5 rounded-full text-sm font-semibold bg-[var(--accent-2)] hover:opacity-90 text-[var(--bg)] transition-all duration-200 active:scale-[0.98] disabled:opacity-50 cursor-pointer shadow-sm"
                >
                  ✓ Opanowałem
                </button>
              </div>

              {/* NAWIGACJA */}
              <div className="flex justify-between items-center w-full px-1 mt-1">
                <button
                  onClick={handlePrev}
                  className="text-[13px] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors font-medium cursor-pointer"
                >
                  ← Poprzednia
                </button>

                <div className="flex gap-1.5 max-w-[220px] items-center justify-center overflow-hidden">
                  {startIdx > 0 && <span className="text-[13px] text-[var(--text-muted)] mr-0.5">…</span>}
                  {visibleDots.map((_, idx) => {
                    const actualIdx = startIdx + idx;
                    const isActive = actualIdx === safeCurrentIndex;
                    return (
                      <span
                        key={actualIdx}
                        className={`h-1.5 rounded-full transition-all duration-300 shrink-0 ${
                          isActive ? "bg-[var(--accent)] w-4" : "bg-[var(--border)] w-1.5"
                        }`}
                      />
                    );
                  })}
                  {endIdx < filteredCards.length && <span className="text-[13px] text-[var(--text-muted)] ml-0.5">…</span>}
                </div>

                <button
                  onClick={handleNext}
                  className="text-[13px] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors font-medium cursor-pointer"
                >
                  Następna →
                </button>
              </div>
            </div>
          ) : (
            /* TRYB LISTY */
            <div className="w-full flex flex-col gap-3.5 relative z-10">
              {filteredCards.map((card) => (
                <div key={card.id} className="cozy-note-card p-5 rounded-[20px] flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-[var(--accent)] font-medium">
                      {card.category} {card.note_title ? `· ${card.note_title}` : ""}
                    </span>

                    {filter === "learning" ? (
                      <button
                        onClick={() => handleMarkStatusList(card.id, "mastered")}
                        className="text-[13px] font-semibold px-3 py-1 rounded-full bg-[var(--accent-2)] text-[var(--bg)] hover:opacity-90 transition-all cursor-pointer active:scale-[0.98]"
                      >
                        ✓ Opanowane
                      </button>
                    ) : (
                      <button
                        onClick={() => handleMarkStatusList(card.id, "learning")}
                        className="text-[13px] font-medium px-3 py-1 rounded-full bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-[var(--danger)] transition-all cursor-pointer active:scale-[0.98]"
                      >
                        Do nauki
                      </button>
                    )}
                  </div>

                  <h4 className="text-lg font-serif font-medium text-[var(--text)] leading-snug">
                    {card.question}
                  </h4>
                  <p className="text-[14px] text-[var(--text-muted)] leading-[1.65] pl-3 border-l-2 border-[var(--border)] italic font-serif select-text">
                    {card.answer}
                  </p>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}