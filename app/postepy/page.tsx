"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";
import { playSound } from "../lib/sounds";
import { useLofi } from "../context/LofiContext";
import { getThemeClasses, CozyTheme } from "../lib/theme";
import { CozyGlowCard } from "../components/CozyGlowCard";
import Link from "next/link";

export default function MojePostepyPage() {
  const router = useRouter();

  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");
  const currentTheme = getThemeClasses(cozyTheme);

  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCozyTheme(savedTheme);
    }
  }, []);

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

  // Stany dla statystyk
  const [quotesCount, setQuotesCount] = useState(0);
  const [credits, setCredits] = useState(0);
  const [essaysCount, setEssaysCount] = useState(0);
  const [essayAverage, setEssayAverage] = useState(0); 
  const [essaySuccessRate, setEssaySuccessRate] = useState(0); 
  const [studyTime, setStudyTime] = useState(0);
  
  // NOWOŚĆ: Stany dla przeczytanych notatek
  const [readNotesCount, setReadNotesCount] = useState(0);
  const [totalNotesCount, setTotalNotesCount] = useState(0);

  const [flashcards, setFlashcards] = useState<any[]>([]);
  const [progress, setProgress] = useState<Record<string, string>>({});

  useEffect(() => {
    async function fetchStats() {
      setLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session?.user) {
          router.push("/");
          return;
        }
        setUser(session.user);
        const userId = session.user.id;

        // Pobieramy dane równolegle (Promise.all) dodając zapytanie o łączną liczbę notatek
        // Pobieramy dane równolegle (Promise.all) wraz z read_notes z profilu
        const [
          profileRes,
          quotesRes,
          essaysRes,
          flashcardsRes,
          progressRes,
          notesCountRes
        ] = await Promise.all([
          supabase.from("profiles").select("essay_credits, read_notes").eq("id", userId).single(), // <--- dodano read_notes
          supabase.from("personal_notes").select("id", { count: "exact", head: true }).eq("user_id", userId),
          supabase.from("essay_evaluations").select("score").eq("user_id", userId),
          supabase.from("flashcards").select("id, era, note_slug, front, back"),
          supabase.from("flashcard_progress").select("flashcard_id, status").eq("user_id", userId),
          supabase.from("notes").select("id", { count: "exact", head: true }) // Zliczanie bazy notatek
        ]);

        // A. Tokeny oraz dokładna liczba przeczytanych notatek z bazy w chmurze
        if (profileRes.data) {
          setCredits(profileRes.data.essay_credits || 0);
          
          if (profileRes.data.read_notes && Array.isArray(profileRes.data.read_notes)) {
            setReadNotesCount(profileRes.data.read_notes.length);
            // Zapisujemy kopię lokalnie dla natychmiastowej spójności
            if (typeof window !== "undefined") {
              localStorage.setItem("read_notes", JSON.stringify(profileRes.data.read_notes));
            }
          }
        }

        // B. Cytaty
        if (quotesRes.count !== null) {
          setQuotesCount(quotesRes.count);
        }

        // C. Liczba wszystkich notatek w bazie
        if (notesCountRes.count !== null) {
          setTotalNotesCount(notesCountRes.count);
        }

        if (profileRes.data) setCredits(profileRes.data.essay_credits || 0);
        if (quotesRes.count !== null) setQuotesCount(quotesRes.count);
        
        // Zapis całkowitej liczby notatek w bazie
        if (notesCountRes.count !== null) {
          setTotalNotesCount(notesCountRes.count);
        }

        if (essaysRes.data) {
          setEssaysCount(essaysRes.data.length);
          let totalScoreNumerator = 0;
          let parsedCount = 0;

          essaysRes.data.forEach((row: any) => {
            const scoreStr = row.score; 
            if (scoreStr && typeof scoreStr === "string") {
              const numerator = parseInt(scoreStr.split("/")[0], 10);
              if (!isNaN(numerator)) {
                totalScoreNumerator += numerator;
                parsedCount++;
              }
            }
          });

          const average = parsedCount > 0 ? parseFloat((totalScoreNumerator / parsedCount).toFixed(1)) : 0;
          setEssayAverage(average);
          setEssaySuccessRate(Math.round((average / 35) * 100));
        }

        if (flashcardsRes.data) setFlashcards(flashcardsRes.data);
        if (progressRes.data) {
          const progressMap: Record<string, string> = {};
          progressRes.data.forEach((row) => {
            progressMap[row.flashcard_id] = row.status;
          });
          setProgress(progressMap);
        }

        // Błyskawiczne zliczanie przeczytanych notatek i czasu z pamięci lokalnej (cache)
        if (typeof window !== "undefined") {
          // 1. Czas nauki
          const savedTime = localStorage.getItem("cozy_study_time_total") || "0";
          setStudyTime(Math.round(parseInt(savedTime) / 60));
          
          // 2. Przeczytane notatki
          const savedReadNotes = localStorage.getItem("read_notes");
          if (savedReadNotes) {
            try {
              const parsedNotes = JSON.parse(savedReadNotes);
              if (Array.isArray(parsedNotes)) {
                setReadNotesCount(parsedNotes.length);
              }
            } catch (e) {}
          }
        }

      } catch (err) {
        console.error("Błąd ładowania statystyk:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, [router]);

  const prettifySlug = (slug: string) => {
    if (!slug) return "";
    const preMapped: Record<string, string> = {
      "lalka": "Lalka",
      "wesele": "Wesele",
      "kordian": "Kordian",
      "pan-tadeusz": "Pan Tadeusz",
      "dziady-cz-iii": "Dziady cz. III",
      "makbet": "Makbet",
      "skapiec": "Skąpiec",
      "dzuma": "Dżuma",
      "rok-1984": "Rok 1984"
    };
    if (preMapped[slug.toLowerCase()]) return preMapped[slug.toLowerCase()];
    return slug.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  };

  const calculateGroupProgress = (erasInGroup: string[]) => {
    const cardsInGroup = flashcards.filter((c) =>
      erasInGroup.some((era) => c.era?.toLowerCase() === era.toLowerCase())
    );
    if (cardsInGroup.length === 0) return 0;
    const masteredInGroup = cardsInGroup.filter((c) => progress[c.id] === "mastered");
    return Math.round((masteredInGroup.length / cardsInGroup.length) * 100);
  };

  const starozytnoscProgress = calculateGroupProgress(["antyk", "starożytność", "średniowiecze", "lament swietokrzyski", "pieśń o rolandzie", "rozmowa mistrza polikarpa"]);
  const renesansProgress = calculateGroupProgress(["renesans", "barok", "oświecenie"]);
  const romantyzmProgress = calculateGroupProgress(["romantyzm", "pozytywizm"]);
  const wspolczesnoscProgress = calculateGroupProgress(["dwudziestolecie", "wojna i okupacja", "współczesność"]);

  const masteredFlashcards = flashcards
    .filter((c) => progress[c.id] === "mastered")
    .map((c) => ({
      ...c,
      category: c.era || "Inne",
      note_title: c.note_slug ? prettifySlug(c.note_slug) : null,
      question: c.front,
      answer: c.back,
    }));

  if (loading) {
    return (
      <div
        data-theme={cozyTheme}
        className="min-h-dvh bg-[var(--bg)] text-[var(--text-muted)] flex items-center justify-center p-8"
      >
        <p className="text-base font-serif italic">Analizowanie Twoich postępów nauki...</p>
      </div>
    );
  }

  const epochGroups = [
    { label: "Starożytność i Średniowiecze", value: starozytnoscProgress },
    { label: "Renesans, Barok i Oświecenie", value: renesansProgress },
    { label: "Romantyzm i Pozytywizm (Lektury kluczowe)", value: romantyzmProgress },
    { label: "Współczesność i Międzywojenne", value: wspolczesnoscProgress },
  ];

  return (
    <div
      data-theme={cozyTheme}
      className="relative min-h-dvh flex flex-col transition-colors duration-300 bg-[var(--bg)] text-[var(--text)] font-sans overflow-x-clip"
    >
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="relative z-10 flex flex-col min-h-dvh">
        <header className="sticky top-0 z-40 border-b border-[var(--border)]/60 bg-[var(--bg)]/95 backdrop-blur-md shadow-[0_6px_24px_rgba(10,7,5,0.35)] transition-colors duration-300">
          <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex w-full md:w-auto items-center justify-between md:justify-start gap-3">
              <button
                onClick={() => {
                  playSound("click");
                  router.push("/");
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/70 hover:border-[var(--accent)]/40 active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                ← Wróć do kącika
              </button>

              <h1 className="md:hidden text-lg font-serif font-medium text-[var(--text)]">
                Moje Postępy
              </h1>
            </div>

            <h1 className="hidden md:block text-xl font-serif font-medium tracking-tight text-[var(--text)] select-none">
              Moje Postępy i Statystyki
            </h1>

            {/* Vinyl Lo-Fi widget spójny z głównym nagłówkiem */}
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

        <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-7 flex flex-col gap-6 flex-1">
          {/* PIĘĆ KAFELKÓW STATYSTYK */}
          <div className="flex flex-col gap-3 w-full">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 w-full">
              <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[20px] flex flex-col items-center justify-center text-center gap-1.5">
                <div className="text-3xl font-serif font-medium tabular-nums text-[var(--text)] leading-none flex items-baseline gap-1">
                  <span className="text-[var(--accent-2)]">{readNotesCount}</span>
                  <span className="text-[14px] font-sans text-[var(--text-muted)]">/ {totalNotesCount}</span>
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-1">Przeczytane notatki</div>
              </CozyGlowCard>

              <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[22px] flex flex-col items-center justify-center text-center gap-1.5">
                <div className="text-3xl font-serif font-medium tabular-nums text-[var(--text)] leading-none flex items-baseline gap-1">
                  <span>{quotesCount}</span>
                  <span className="text-[14px] font-sans text-[var(--text-muted)]">/ 100</span>
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-1">Zapisane cytaty</div>
              </CozyGlowCard>

              <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[20px] flex flex-col items-center justify-center text-center gap-1.5">
                <div className="text-3xl font-serif font-medium tabular-nums text-[var(--accent)] leading-none">
                  {credits}
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-1">Kredyty AI</div>
              </CozyGlowCard>

              <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[22px] flex flex-col items-center justify-center text-center gap-1.5">
                <div className="text-3xl font-serif font-medium tabular-nums text-[var(--text)] leading-none">
                  {essaysCount}
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-1">Ocenione rozprawki</div>
              </CozyGlowCard>

              <CozyGlowCard currentTheme={currentTheme} className="p-5 rounded-[20px] flex flex-col items-center justify-center text-center gap-1.5 md:col-span-1 lg:col-span-1 col-span-2">
                <div className="text-3xl font-serif font-medium tabular-nums text-[var(--text)] leading-none">
                  {studyTime} <span className="text-base font-sans text-[var(--text-muted)]">min</span>
                </div>
                <div className="text-[13px] text-[var(--text-muted)] mt-1">Łączny czas nauki</div>
              </CozyGlowCard>
            </div>

            {/* Przypis informacyjny */}
            <p className="text-[13px] text-[var(--text-muted)] leading-[1.65] px-1">
              <strong className="text-[var(--text)] font-medium">Ważne:</strong> Twój łączny czas nauki ze stopera zapisywany jest lokalnie w pamięci tej przeglądarki (wyczyszczenie historii przeglądania zresetuje tę jedną statystykę). Przeczytane notatki, fiszki, historia ocen AI i zapisane cytaty są bezpiecznie zapisywane w chmurze i synchronizowane między Twoimi urządzeniami.
            </p>
          </div>

          {essaysCount > 0 && (
            <CozyGlowCard currentTheme={currentTheme} className="p-6 sm:p-7 rounded-[24px] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="text-left max-w-xl">
                <h2 className="text-[13px] font-medium text-[var(--accent)] mb-1.5">
                  Analiza pisania rozprawek AI
                </h2>
                <p className="text-[14px] text-[var(--text-muted)] leading-[1.65]">
                  {essayAverage >= 28 ? (
                    <span>
                      <strong className="text-[var(--text)] font-medium">Poziom mistrzowski.</strong> Twoje wypracowania wykraczają merytorycznie poza schematy. Masz świetnie opanowane kryteria CKE i dojrzały język. Jesteś w pełni gotowy!
                    </span>
                  ) : essayAverage >= 17.5 ? (
                    <span>
                      <strong className="text-[var(--text)] font-medium">Solidna i stabilna forma.</strong> Wykazujesz się zadowalającą wiedzą merytoryczną. Skup się teraz na eliminacji drobnych błędów językowych i spójności.
                    </span>
                  ) : (
                    <span>
                      <strong className="text-[var(--text)] font-medium">Trening czyni mistrza.</strong> Każda napisana i przeanalizowana praca to krok bliżej do sukcesu. Sprawdź szczegółowe uwagi krytyka w historii ocen!
                    </span>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 shrink-0 text-center">
                <div className="flip-tile px-4 py-3">
                  <span className="block text-2xl font-serif font-medium tabular-nums text-[var(--text)] leading-tight">
                    {essaysCount}
                  </span>
                  <span className="text-[13px] text-[var(--text-muted)] mt-1 block">Napisane</span>
                </div>
                <div className="flip-tile px-4 py-3">
                  <span className="block text-2xl font-serif font-medium tabular-nums text-[var(--accent)] leading-tight">
                    {essayAverage}
                    <span className="text-[13px] font-sans text-[var(--text-muted)]"> / 35</span>
                  </span>
                  <span className="text-[13px] text-[var(--text-muted)] mt-1 block">Średnia</span>
                </div>
                <div className="flip-tile px-4 py-3">
                  <span className="block text-2xl font-serif font-medium tabular-nums text-[var(--text)] leading-tight">
                    {essaySuccessRate}%
                  </span>
                  <span className="text-[13px] text-[var(--text-muted)] mt-1 block">Skuteczność</span>
                </div>
              </div>
            </CozyGlowCard>
          )}

          {/* Postęp opanowania epok */}
          <CozyGlowCard currentTheme={currentTheme} className="p-6 sm:p-7 rounded-[22px] flex flex-col gap-5">
            <div>
              <h2 className="text-lg font-serif font-medium text-[var(--text)]">
                Postęp opanowania epok
              </h2>
              <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.65]">
                Procenty wyliczają się automatycznie na podstawie fiszek, które oznaczyłeś jako „Opanowane” w strefie nauki.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              {epochGroups.map((group) => (
                <div key={group.label} className="flex flex-col gap-2">
                  <div className="flex justify-between items-baseline text-[14px]">
                    <span className="text-[var(--text)]">{group.label}</span>
                    <span className="tabular-nums text-[13px] font-medium text-[var(--accent)]">
                      {group.value}%
                    </span>
                  </div>
                  <div
                    className="relative w-full h-3 rounded-full overflow-hidden bg-[var(--bg)]/75 border border-[var(--border)] shadow-[inset_0_1px_3px_rgba(8,6,4,0.55)]"
                    role="progressbar"
                    aria-valuenow={group.value}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={group.label}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-400 ease-out"
                      style={{
                        width: `${group.value}%`,
                        minWidth: group.value > 0 ? "8px" : "0px",
                        background:
                          group.value >= 100
                            ? "linear-gradient(90deg, #8a9a7b 0%, #a4b594 100%)"
                            : "linear-gradient(90deg, #b87a35 0%, #e0a458 70%, #f0be7a 100%)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CozyGlowCard>

          {/* Ostatnio opanowane fiszki */}
          <CozyGlowCard currentTheme={currentTheme} className="p-6 sm:p-7 rounded-[24px] flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-serif font-medium text-[var(--text)]">
                Ostatnio opanowane fiszki{" "}
                <span className="text-[var(--accent-2)] tabular-nums font-normal">({masteredFlashcards.length})</span>
              </h2>
              <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.65]">
                Oto lista pojęć i zagadnień maturalnych, które pomyślnie opanowałeś w strefie szybkich fiszek:
              </p>
            </div>

            {masteredFlashcards.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {masteredFlashcards.slice(-4).reverse().map((card) => (
                  <div
                    key={card.id}
                    className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 text-left flex flex-col gap-2 transition-colors duration-200 hover:border-[var(--accent-2)]/40"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="text-[var(--text-muted)] truncate">
                        {card.category} {card.note_title ? `· ${card.note_title}` : ""}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-2-soft)] text-[var(--accent-2)] font-medium shrink-0">
                        Opanowane
                      </span>
                    </div>
                    <h4 className="text-base font-serif font-medium text-[var(--text)] leading-snug">
                      {card.question}
                    </h4>
                    <p className="text-[14px] text-[var(--text-muted)] italic leading-[1.65] border-l-2 border-[var(--border)] pl-3 font-serif">
                      {card.answer}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 px-4 border border-dashed border-[var(--border)] rounded-[18px] bg-[var(--surface-2)]/40">
                <p className="font-hand text-2xl text-[var(--text)]">
                  Nie opanowałeś jeszcze żadnej fiszki w tym kąciku.
                </p>
                <p className="text-[13px] text-[var(--text-muted)] mt-2 leading-[1.65] max-w-sm mx-auto">
                  Przejdź do zakładki{" "}
                  <Link href="/fiszki" className="text-[var(--accent)] hover:underline font-medium">
                    Szybkie Fiszki
                  </Link>
                  , rozpocznij powtórkę i kliknij „Opanowałem!”, aby zobaczyć tu swoje sukcesy.
                </p>
              </div>
            )}
          </CozyGlowCard>
        </main>
      </div>
    </div>
  );
}