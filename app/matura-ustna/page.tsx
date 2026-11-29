// app/matura-ustna/page.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";
import { playSound } from "../lib/sounds";
import { useLofi } from "../context/LofiContext";
import { getThemeClasses, CozyTheme } from "../lib/theme";

type ExamMode = "both" | "public_only" | "unseen_only";

export default function MaturaUstnaPage() {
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
  const [credits, setCredits] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Dynamiczna lista pytań pobrana ze Supabase
  const [ckeQuestions, setCkeQuestions] = useState<any[]>([]);
  
  // Wylosowany pełny zestaw egzaminacyjny (Jawne + Niejawne)
  const [selectedSet, setSelectedSet] = useState<{
    publicQuestion: any;
    unseenQuestion: any;
  } | null>(null);

  // Wybór zakresu treningu (Oba zadania / Tylko jawne / Tylko niejawne)
  const [examMode, setExamMode] = useState<ExamMode>("both");

  // Stany egzaminu (Osobne brudnopisy dla zadań)
  const [draftTextPublic, setDraftTextPublic] = useState(""); 
  const [draftTextUnseen, setDraftTextUnseen] = useState(""); 
  const [speechText, setSpeechText] = useState(""); // wspólna wypowiedź ustna
  
  // Stoper przygotowania (15 minut)
  const [prepTimeLeft, setPrepTimeLeft] = useState(15 * 60);
  const [isPrepTimerRunning, setIsPrepTimerRunning] = useState(false);

  // Rezultat z wirtualnej komisji AI
  const [evaluationResult, setEvaluationResult] = useState<any | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // Dyktowanie głosowe
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Stany nowego przytulnego okna modalnego dla modelowych odpowiedzi
  const [isOutlineModalOpen, setIsOutlineModalOpen] = useState(false);
  const [outlineModalTitle, setOutlineModalTitle] = useState("");
  const [outlineModalContent, setOutlineModalContent] = useState("");

  // Monitorowanie sesji, tokenów i wczytywanie bazy pytań
  useEffect(() => {
    async function fetchInitialData() {
      setLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        let userId = null;
        if (session?.user) {
          setUser(session.user);
          userId = session.user.id;

          const { data: profile } = await supabase
            .from("profiles")
            .select("essay_credits")
            .eq("id", userId)
            .single();
            
          if (profile) {
            setCredits(profile.essay_credits);
          }
        }

        // Pobranie wszystkich pytań z tabeli cke_oral_questions
        const { data: questionsData, error: questionsError } = await supabase
          .from("cke_oral_questions")
          .select("*")
          .order("id", { ascending: true });

        if (!questionsError && questionsData) {
          setCkeQuestions(questionsData);
        }
      } catch (err) {
        console.error("Błąd ładowania danych początkowych:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchInitialData();
  }, []);

  // Obsługa stopera przygotowania
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPrepTimerRunning && prepTimeLeft > 0) {
      interval = setInterval(() => {
        setPrepTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (prepTimeLeft === 0 && isPrepTimerRunning) {
      setIsPrepTimerRunning(false);
      playSound("error");
      alert("Czas na przygotowanie minął! Przejdź do wygłoszenia mowy 🎙️");
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPrepTimerRunning, prepTimeLeft]);

  // LOSOWANIE PEŁNEGO ZESTAWU EGZAMINACYJNEGO
  const handleDrawSet = () => {
    if (isRecording) stopSpeechRecognition();

    const publicPool = ckeQuestions.filter((q) => q.is_public !== false);
    const unseenPool = ckeQuestions.filter((q) => q.is_public === false);

    if (publicPool.length === 0 || unseenPool.length === 0) {
      alert("Baza pytań w Supabase nie jest w pełni skonfigurowana. Potrzebujesz min. 1 pytania jawnego i 1 niejawnego.");
      return;
    }

    playSound("success");
    
    // Losujemy po jednym z każdej grupy
    const randPublic = publicPool[Math.floor(Math.random() * publicPool.length)];
    const randUnseen = unseenPool[Math.floor(Math.random() * unseenPool.length)];

    setSelectedSet({
      publicQuestion: randPublic,
      unseenQuestion: randUnseen
    });

    // Reset stanów
    setDraftTextPublic("");
    setDraftTextUnseen("");
    setSpeechText("");
    setEvaluationResult(null);
    setPrepTimeLeft(15 * 60); // Reset stopera do 15 min
    setIsPrepTimerRunning(false);
  };

  const startPrepTimer = () => {
    playSound("click");
    setIsPrepTimerRunning(true);
  };

  const pausePrepTimer = () => {
    playSound("click");
    setIsPrepTimerRunning(false);
  };

  const formatPrepTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Dyktowanie głosowe na żywo
  const startSpeechRecognition = () => {
    if (typeof window === "undefined") return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("⚠️ Twoja przeglądarka nie wspiera dyktowania mowy. Otwórz stronę w Google Chrome lub Microsoft Edge, aby korzystać z mikrofonu!");
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = "pl-PL";
      rec.continuous = true;
      rec.interimResults = true;

      rec.onstart = () => {
        playSound("click");
        setIsRecording(true);
      };

      rec.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          currentTranscript += event.results[i][0].transcript;
        }

        if (currentTranscript) {
          if (event.results[event.results.length - 1].isFinal) {
            setSpeechText((prev) => {
              const cleanPrev = prev.trim();
              return cleanPrev ? `${cleanPrev} ${currentTranscript.trim()}` : currentTranscript.trim();
            });
          }
        }
      };

      rec.onerror = (err: any) => {
        console.error("Speech Recognition Error:", err.error);
        if (err.error === "not-allowed" || err.error === "service-not-allowed") {
          alert("🔒 Dostęp do mikrofonu został zablokowany! Zezwól na dostęp do mikrofonu w ustawieniach przeglądarki.");
        } else if (err.error === "network") {
          alert("Błąd połączenia z usługą rozpoznawania mowy.");
        }
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (e) {
      console.error("Błąd mikrofonu:", e);
      alert("Nie udało się uruchomić mikrofonu.");
      setIsRecording(false);
    }
  };

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
      setIsRecording(false);
      playSound("success");
    }
  };

  const handleOpenOutlineModal = (title: string, content: string) => {
    try {
      playSound("click");
    } catch (_) {}
    setOutlineModalTitle(title);
    setOutlineModalContent(content);
    setIsOutlineModalOpen(true);
  };

  // Wysyłanie do wirtualnej komisji AI
  const handleSubmitExam = async () => {
    if (isRecording) stopSpeechRecognition();

    const wordCount = speechText.split(/\s+/).filter(Boolean).length;
    if (wordCount < 50) {
      playSound("error");
      alert("Wypowiedź jest za krótka! Wygłoś lub wpisz co najmniej 50 słów.");
      return;
    }
    if (wordCount > 2000) {
      playSound("error");
      alert("Twoja wypowiedź przekracza limit 2000 słów.");
      return;
    }

    const KOSZT_EGZAMINU = examMode === "both" ? 3 : 2;
    if (credits < KOSZT_EGZAMINU) {
      playSound("error");
      alert(`Niewystarczająca liczba tokenów! Potrzebujesz min. ${KOSZT_EGZAMINU} tokenów.`);
      return;
    }

    if (!selectedSet) return;

    setEvaluating(true);
    setEvaluationResult(null);
    playSound("click");
    try {
      const response = await fetch("/api/matura-ustna/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicQuestion: selectedSet.publicQuestion,
          unseenQuestion: selectedSet.unseenQuestion,
          draftPublic: examMode === "unseen_only" ? "" : draftTextPublic,
          draftUnseen: examMode === "public_only" ? "" : draftTextUnseen,
          speech: speechText,
          unseenImageUrl: selectedSet.unseenQuestion.image_url || null,
          examMode: examMode 
        })
      });

      const data = await response.json();

      if (response.ok && data.result) {
        setEvaluationResult(data.result);
        playSound("success");
        setCredits((prev) => Math.max(0, prev - KOSZT_EGZAMINU));
      } else {
        playSound("error");
        alert(data.error || "Wystąpił błąd podczas analizy egzaminu.");
      }
    } catch (err) {
      console.error(err);
      playSound("error");
      alert("Błąd połączenia z wirtualną komisją.");
    } finally {
      setEvaluating(false);
    }
  };

  const currentWordCount = speechText.split(/\s+/).filter(Boolean).length;
  const KOSZT_EGZAMINU = examMode === "both" ? 3 : 2;

  const cleanPreviewText = (text: string) => {
    if (!text) return "";
    return text.replace(/\*\*/g, "").replace(/\*\s+/g, "• ");
  };

  const formatOutlineContent = (text: string) => {
    if (!text) return null;
    
    let cleanText = text
      .replace(/\*\s+\*\*/g, "**") 
      .replace(/\*\s+/g, "• ");   

    const lines = cleanText.split("\n");
    
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={idx} className="h-3" />;

      const isHeader = 
        trimmed.toUpperCase().startsWith("**TEZA") || 
        trimmed.toUpperCase().startsWith("**ROZWINIĘCIE") || 
        trimmed.toUpperCase().startsWith("**KONTEKST") ||
        trimmed.toUpperCase().startsWith("TEZA:") ||
        trimmed.toUpperCase().startsWith("ROZWINIĘCIE:") ||
        trimmed.toUpperCase().startsWith("KONTEKST:");

      if (isHeader) {
        const headerText = trimmed.replace(/\*\*/g, "").replace(/:/g, "");
        return (
          <h4 
            key={idx} 
            className="text-xs uppercase tracking-widest text-[#c68a4c] font-extrabold mt-6 mb-2 border-b border-stone-800/80 pb-1.5 w-fit"
          >
            {headerText}
          </h4>
        );
      }

      if (trimmed.startsWith("•") || trimmed.startsWith("-")) {
        let bulletContent = trimmed.substring(1).trim();
        
        if (bulletContent.startsWith("**")) {
          const endBoldIdx = bulletContent.indexOf("**", 2);
          if (endBoldIdx !== -1) {
            const boldText = bulletContent.substring(2, endBoldIdx).replace(/:/g, "");
            const restText = bulletContent.substring(endBoldIdx + 2).trim();
            return (
              <div key={idx} className="flex gap-2.5 items-start text-xs sm:text-sm text-stone-300 leading-relaxed font-sans pl-1 mb-2">
                <span className="text-amber-500 font-extrabold select-none">▪</span>
                <p>
                  <strong className="text-[#c68a4c] font-semibold">{boldText}: </strong>
                  {restText}
                </p>
              </div>
            );
          }
        }

        const cleanedBullet = bulletContent.replace(/\*\*/g, "");
        return (
          <div key={idx} className="flex gap-2.5 items-start text-xs sm:text-sm text-stone-300 leading-relaxed font-sans pl-1 mb-2">
            <span className="text-amber-500 font-extrabold select-none">▪</span>
            <p>{cleanedBullet}</p>
          </div>
        );
      }

      const cleanParagraph = trimmed.replace(/\*\*/g, "");
      return (
        <p 
          key={idx} 
          className="text-xs sm:text-sm text-stone-300 leading-relaxed font-serif italic pl-1 mb-4 select-text"
        >
          {cleanParagraph}
        </p>
      );
    });
  };

  return (
    <div
      data-theme={cozyTheme}
      className="relative min-h-dvh flex flex-col transition-colors duration-300 bg-[var(--bg)] text-[var(--text)] font-sans overflow-x-clip"
    >
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="relative z-10 flex flex-col min-h-dvh">
        {/* NAGŁÓWEK */}
        <header className="sticky top-0 z-40 border-b border-[var(--border)]/60 bg-[var(--bg)]/95 backdrop-blur-md shadow-[0_6px_24px_rgba(10,7,5,0.35)] transition-colors duration-300">
          <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 py-3 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex w-full md:w-auto items-center justify-between md:justify-start gap-3">
              <button
                onClick={() => {
                  if (isRecording) stopSpeechRecognition();
                  playSound("click");
                  router.push("/");
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)]/70 hover:border-[var(--accent)]/40 active:scale-[0.98] transition-all duration-200 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                ← Wróć do kącika
              </button>
              <h1 className="md:hidden text-lg font-serif font-medium text-[var(--text)]">
                Matura Ustna
              </h1>
            </div>

            <h1 className="hidden md:block text-xl font-serif font-medium tracking-tight text-[var(--text)] select-none">
              Symulator Matury Ustnej AI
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
                  {lofiTracks[currentTrackIndex]?.name || "Lofi"}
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

        {/* GŁÓWNA ZAWARTOŚĆ */}
        <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-7 flex flex-col gap-6 flex-1">
          {/* PANEL STATUSU TOKENÓW */}
          <div className="cozy-card w-full flex flex-wrap items-center justify-between gap-3 px-5 py-4 rounded-[20px]">
            <span className="text-[14px] text-[var(--text)]">
              Twoje kredyty:{" "}
              <strong className="font-serif text-lg tabular-nums text-[var(--accent)] ml-1">
                {credits}
              </strong>{" "}
              <span className="text-[var(--text-muted)]">tokenów</span>
            </span>
            <span className="text-[13px] text-[var(--text-muted)]">
              Egzamin {examMode === "both" ? "pełny" : "jednostkowy"} · koszt:{" "}
              <strong className="text-[var(--text)] tabular-nums">{KOSZT_EGZAMINU}</strong> tokeny
            </span>
          </div>

          {/* KROK 1: LOSOWANIE ZESTAWU */}
          <div className="cozy-card p-6 sm:p-7 rounded-[24px] flex flex-col gap-5 text-center">
            <div className="flex flex-col gap-2.5 bg-[var(--surface-2)]/70 border border-[var(--border)]/60 p-3.5 rounded-[18px] max-w-xl mx-auto w-full text-left">
              <span className="text-[13px] text-[var(--text-muted)] px-1">
                Wybierz zakres treningu
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: "both" as const, label: "Oba zadania (3 tok.)", desc: "Pełny zestaw · 30 pkt" },
                  { id: "public_only" as const, label: "Tylko jawne (2 tok.)", desc: "Lektura · 15 pkt" },
                  { id: "unseen_only" as const, label: "Tylko niejawne (2 tok.)", desc: "Obraz lub tekst · 15 pkt" },
                ].map((modeItem) => (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() => {
                      playSound("click");
                      setExamMode(modeItem.id);
                      setEvaluationResult(null);
                    }}
                    className={`px-3 py-2.5 rounded-[14px] border flex flex-col items-center justify-center gap-0.5 transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                      examMode === modeItem.id
                        ? "bg-[var(--accent)] text-[var(--bg)] border-[var(--accent)] font-semibold shadow-[var(--shadow-pill-active)]"
                        : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)]/60 hover:text-[var(--text)]"
                    }`}
                  >
                    <span className="text-[13px]">{modeItem.label}</span>
                    <span className={`text-[13px] ${examMode === modeItem.id ? "opacity-80" : "opacity-75"}`}>
                      {modeItem.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-serif font-medium text-[var(--text)]">
                Krok 1 · Losowanie zestawu egzaminacyjnego
              </h2>
              <p className="text-[13px] text-[var(--text-muted)] mt-1 leading-[1.65]">
                Zgodnie z wymogami CKE wylosujesz zestaw złożony z pytania jawnego oraz pytania niejawnego.
              </p>
            </div>

            <button
              onClick={handleDrawSet}
              className="w-fit mx-auto px-6 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-sm transition-all duration-200 active:scale-[0.98] shadow-sm cursor-pointer"
            >
              Wylosuj zestaw maturalny
            </button>

            {selectedSet && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2 text-left">
                {/* ZADANIE 1: PYTANIE JAWNE */}
                {(examMode === "both" || examMode === "public_only") && (
                  <div className={`p-5 rounded-[18px] bg-[var(--surface-2)] border border-[var(--border)]/70 border-l-[3px] border-l-[var(--accent)] flex flex-col gap-3 ${examMode !== "both" ? "md:col-span-2" : ""}`}>
                    <span className="text-[13px] font-medium text-[var(--accent)]">
                      Zadanie 1 · Pytanie jawne ({selectedSet.publicQuestion.category})
                    </span>
                    <h4 className="text-base sm:text-lg font-serif font-medium text-[var(--text)] leading-snug">
                      {selectedSet.publicQuestion.question}
                    </h4>
                  </div>
                )}

                {/* ZADANIE 2: PYTANIE NIEJAWNE */}
                {(examMode === "both" || examMode === "unseen_only") && (
                  <div className={`p-5 rounded-[18px] bg-[var(--surface-2)] border border-[var(--border)]/70 border-l-[3px] border-l-[var(--accent-2)] flex flex-col gap-3 ${examMode !== "both" ? "md:col-span-2" : ""}`}>
                    <span className="text-[13px] font-medium text-[var(--accent-2)]">
                      Zadanie 2 · Pytanie niejawne ({selectedSet.unseenQuestion.category})
                    </span>

                    {selectedSet.unseenQuestion.image_url && (
                      <div className="w-full rounded-[14px] overflow-hidden border border-[var(--border)]/60 bg-[var(--bg)]/60 my-1 flex items-center justify-center max-h-64 sm:max-h-72">
                        <img
                          src={selectedSet.unseenQuestion.image_url}
                          alt="Materiał bodźcowy CKE"
                          className="max-w-full max-h-64 sm:max-h-72 object-contain select-none"
                        />
                      </div>
                    )}

                    {selectedSet.unseenQuestion.stimulus_text && (
                      <div className="w-full rounded-[14px] p-4 border border-[var(--border)]/60 bg-[var(--surface)] my-1 max-h-64 sm:max-h-72 overflow-y-auto scroll-region text-left">
                        <span className="text-[13px] text-[var(--text-muted)] block mb-1.5">
                          Tekst źródłowy
                        </span>
                        <p className="text-[14px] text-[var(--text)] leading-[1.65] font-serif italic whitespace-pre-line select-text">
                          {selectedSet.unseenQuestion.stimulus_text.replace(/\\n/g, "\n")}
                        </p>
                      </div>
                    )}

                    <h4 className="text-base sm:text-lg font-serif font-medium text-[var(--text)] leading-snug">
                      {selectedSet.unseenQuestion.question}
                    </h4>
                  </div>
                )}
              </div>
            )}
          </div>

          {selectedSet && (
            <>
              {/* KROK 2: STOPER I BRUDNOPISY */}
              <div className="cozy-card p-6 sm:p-7 rounded-[22px] flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)]/50 pb-4">
                  <div>
                    <h2 className="text-lg font-serif font-medium text-[var(--text)]">
                      Krok 2 · Przygotowanie konspektu (15 minut)
                    </h2>
                    <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                      Sporządź notatki i plany odpowiedzi dla wybranego zakresu.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 bg-[var(--surface-2)] border border-[var(--border)]/70 px-4 py-2 rounded-full self-start sm:self-auto">
                    <span className="text-xl font-serif font-medium tabular-nums text-[var(--text)]">
                      {formatPrepTime(prepTimeLeft)}
                    </span>
                    {isPrepTimerRunning ? (
                      <button
                        onClick={pausePrepTimer}
                        className="text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                      >
                        Pauza
                      </button>
                    ) : (
                      <button
                        onClick={startPrepTimer}
                        className="text-[13px] font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] cursor-pointer"
                      >
                        Start
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(examMode === "both" || examMode === "public_only") && (
                    <div className={`flex flex-col gap-2 ${examMode !== "both" ? "md:col-span-2" : ""}`}>
                      <span className="text-[13px] font-medium text-[var(--accent)] px-1">
                        Brudnopis · Zadanie 1 (pytanie jawne)
                      </span>
                      <textarea
                        placeholder="Zapisz tu tezy, argumenty i odwołania literackie do zadania 1..."
                        value={draftTextPublic}
                        onChange={(e) => setDraftTextPublic(e.target.value)}
                        rows={7}
                        className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[16px] p-4 sm:p-5 text-[15px] text-[var(--text)] font-serif leading-[1.65] placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent)] transition-colors resize-y"
                      />
                    </div>
                  )}

                  {(examMode === "both" || examMode === "unseen_only") && (
                    <div className={`flex flex-col gap-2 ${examMode !== "both" ? "md:col-span-2" : ""}`}>
                      <span className="text-[13px] font-medium text-[var(--accent-2)] px-1">
                        Brudnopis · Zadanie 2 (pytanie niejawne)
                      </span>
                      <textarea
                        placeholder="Zapisz tu interpretację obrazu, wnioski i konteksty do zadania 2..."
                        value={draftTextUnseen}
                        onChange={(e) => setDraftTextUnseen(e.target.value)}
                        rows={7}
                        className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[16px] p-4 sm:p-5 text-[15px] text-[var(--text)] font-serif leading-[1.65] placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent)] transition-colors resize-y"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* KROK 3: WYPOWIEDŹ MONOLOGOWA */}
              <div className="cozy-card p-6 sm:p-7 rounded-[24px] flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)]/50 pb-4">
                  <div>
                    <h2 className="text-lg font-serif font-medium text-[var(--text)]">
                      Krok 3 · Wygłoszenie wypowiedzi monologowej
                    </h2>
                    <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                      Użyj przycisku dyktowania lub wpisz swoją wypowiedź.
                    </p>
                  </div>

                  {isRecording ? (
                    <button
                      onClick={stopSpeechRecognition}
                      className="flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--danger)]/50 bg-[var(--danger-soft)] text-[var(--danger)] font-semibold text-[13px] transition-all cursor-pointer self-start sm:self-auto"
                    >
                      <span className="w-2 h-2 rounded-full bg-[var(--danger)]" />
                      Zatrzymaj dyktowanie
                    </button>
                  ) : (
                    <button
                      onClick={startSpeechRecognition}
                      className="px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)]/50 text-[var(--text)] font-medium text-[13px] transition-all active:scale-[0.98] cursor-pointer self-start sm:self-auto"
                    >
                      Mów (dyktuj)
                    </button>
                  )}
                </div>

                <textarea
                  placeholder="Wpisz lub kliknij 'Mów (dyktuj)', aby nagrać swoją wypowiedź monologową..."
                  value={speechText}
                  onChange={(e) => setSpeechText(e.target.value)}
                  rows={10}
                  className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[18px] p-5 sm:p-6 text-base sm:text-lg text-[var(--text)] font-serif leading-[1.75] placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent)] transition-colors resize-y min-h-[260px]"
                />

                <div className="flex justify-between text-[13px] text-[var(--text-muted)] px-1">
                  <span className="tabular-nums">Znaków: {speechText.length}</span>
                  <span className={`tabular-nums ${currentWordCount > 2000 ? "text-[var(--danger)] font-medium" : ""}`}>
                    Słów: {currentWordCount} / 2000
                  </span>
                </div>

                <button
                  onClick={handleSubmitExam}
                  disabled={evaluating || credits < KOSZT_EGZAMINU}
                  className="w-full py-3.5 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-sm transition-all duration-200 active:scale-[0.98] disabled:opacity-50 shadow-sm cursor-pointer"
                >
                  {evaluating
                    ? "Wirtualna Komisja CKE analizuje Twój egzamin..."
                    : `Wyślij zestaw do weryfikacji AI (${KOSZT_EGZAMINU} tokeny)`}
                </button>

                {evaluating && (
                  <div className="p-4 rounded-[16px] bg-[var(--accent-soft)] border border-[var(--accent)]/35 text-[13px] text-[var(--text-muted)] leading-[1.65]">
                    <strong className="text-[var(--accent)] font-medium">
                      Wirtualna Komisja analizuje Twój egzamin. Nie odświeżaj strony.
                    </strong>{" "}
                    W razie błędu połączenia tokeny zostaną automatycznie zwrócone na Twoje konto.
                  </div>
                )}
              </div>
            </>
          )}

          {/* KROK 4: REZULTAT OCENY KOMISJI */}
          {evaluationResult && (
            <div className="cozy-card p-6 sm:p-8 rounded-[24px] flex flex-col gap-6 w-full text-left border-[var(--accent-2)]/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border)]/60 pb-5 gap-4">
                <div>
                  <h2 className="text-xl font-serif font-medium text-[var(--text)]">
                    Protokół egzaminu ustnego
                  </h2>
                  <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                    Ocena na podstawie kryteriów CKE (Formuła 2023)
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-3xl font-serif font-medium tabular-nums text-[var(--accent-2)] bg-[var(--surface-2)] px-4 py-2 rounded-[16px] border border-[var(--border)]/70">
                    {evaluationResult.score}
                  </span>
                  <span
                    className={`text-[13px] font-semibold px-3 py-1 rounded-full ${
                      evaluationResult.status === "ZDANE"
                        ? "bg-[var(--accent-2)] text-[var(--bg)]"
                        : "bg-[var(--danger-soft)] text-[var(--danger)] border border-[var(--danger)]/40"
                    }`}
                  >
                    {evaluationResult.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                {evaluationResult.details?.map((detail: any, idx: number) => {
                  let formattedPoints = detail.points;
                  if (typeof detail.points === "string") {
                    const match = detail.points.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+)$/);
                    if (match) {
                      formattedPoints = `${Math.round(parseFloat(match[1]))}/${match[2]}`;
                    }
                  }

                  return (
                    <div
                      key={idx}
                      className="p-5 rounded-[18px] bg-[var(--surface-2)] border border-[var(--border)]/60 flex flex-col gap-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]/50 text-[13px]">
                        <span className="font-medium text-[var(--text)]">{detail.criterion}</span>
                        <span className="text-[var(--accent)] tabular-nums font-semibold shrink-0">
                          {formattedPoints}
                        </span>
                      </div>
                      <p className="text-[13px] text-[var(--text-muted)] leading-[1.65]">
                        {detail.comment}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {evaluationResult.imageAnalysis && (
                  <div className="p-4 rounded-[16px] bg-[var(--surface-2)]/70 border border-[var(--border)]/60">
                    <h4 className="text-[13px] font-medium text-[var(--accent)] mb-1.5">
                      Ocena interpretacji materiału (Zadanie 2)
                    </h4>
                    <p className="text-[13px] text-[var(--text-muted)] leading-[1.65]">
                      {evaluationResult.imageAnalysis}
                    </p>
                  </div>
                )}
                {evaluationResult.summary && (
                  <div className="p-4 rounded-[16px] bg-[var(--surface-2)]/70 border border-[var(--border)]/60">
                    <h4 className="text-[13px] font-medium text-[var(--accent)] mb-1.5">
                      Podsumowanie komisji
                    </h4>
                    <p className="text-[13px] text-[var(--text)] italic leading-[1.65]">
                      {evaluationResult.summary}
                    </p>
                  </div>
                )}
              </div>

              {evaluationResult.followUpQuestions && evaluationResult.followUpQuestions.length > 0 && (
                <div className="p-5 rounded-[18px] bg-[var(--surface-2)] border border-[var(--border)]/60 flex flex-col gap-3">
                  <h4 className="text-[14px] font-serif font-medium text-[var(--text)]">
                    Pytania dopytujące od komisji
                  </h4>
                  <div className="grid grid-cols-1 gap-2.5">
                    {evaluationResult.followUpQuestions.map((question: string, qIdx: number) => (
                      <div
                        key={qIdx}
                        className="p-3.5 rounded-[14px] bg-[var(--surface)] border border-[var(--border)]/50 text-[14px] text-[var(--text)] leading-[1.6] font-serif flex gap-3"
                      >
                        <span className="text-[var(--accent)] font-sans font-semibold shrink-0">{qIdx + 1}.</span>
                        <p className="italic">{question}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedSet && (
                <div className="p-5 rounded-[18px] bg-[var(--surface-2)] border border-[var(--border)]/60 flex flex-col gap-3.5">
                  <h4 className="text-[14px] font-serif font-medium text-[var(--accent)]">
                    Modelowe plany odpowiedzi (wzorzec CKE)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {(examMode === "both" || examMode === "public_only") && (
                      <div
                        onClick={() =>
                          handleOpenOutlineModal(
                            "Zadanie 1 (Pytanie jawne)",
                            evaluationResult?.modelOutlines?.public ||
                              selectedSet?.publicQuestion?.model_outline ||
                              "Brak opracowania."
                          )
                        }
                        className="p-4 rounded-[14px] bg-[var(--surface)] border border-[var(--border)]/60 hover:border-[var(--accent)]/45 cursor-pointer transition-all flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-[var(--text)]">Zadanie 1 (pytanie jawne)</span>
                          <span className="text-[var(--accent)]">Otwórz →</span>
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] italic font-serif line-clamp-3 leading-[1.6]">
                          {cleanPreviewText(
                            evaluationResult?.modelOutlines?.public ||
                              selectedSet?.publicQuestion?.model_outline
                          )}
                        </p>
                      </div>
                    )}
                    {(examMode === "both" || examMode === "unseen_only") && (
                      <div
                        onClick={() =>
                          handleOpenOutlineModal(
                            "Zadanie 2 (Pytanie niejawne)",
                            evaluationResult?.modelOutlines?.unseen ||
                              selectedSet?.unseenQuestion?.model_outline ||
                              "Brak opracowania."
                          )
                        }
                        className="p-4 rounded-[14px] bg-[var(--surface)] border border-[var(--border)]/60 hover:border-[var(--accent)]/45 cursor-pointer transition-all flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-[var(--text)]">Zadanie 2 (pytanie niejawne)</span>
                          <span className="text-[var(--accent)]">Otwórz →</span>
                        </div>
                        <p className="text-[13px] text-[var(--text-muted)] italic font-serif line-clamp-3 leading-[1.6]">
                          {cleanPreviewText(
                            evaluationResult?.modelOutlines?.unseen ||
                              selectedSet?.unseenQuestion?.model_outline
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <p className="text-[13px] text-[var(--text-muted)] leading-[1.6] border-t border-[var(--border)]/50 pt-3">
                Uwaga: Symulator ocenia odpowiedź rygorystycznie według kryteriów CKE (Formuła 2023). Rzeczywista ocena ludzkiej komisji może być bardziej elastyczna.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* MODAL ODPOWIEDZI WZORCOWYCH */}
      {isOutlineModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setIsOutlineModalOpen(false)} />
          <div className="cozy-card relative max-w-xl w-full p-6 sm:p-7 rounded-[24px] z-10 flex flex-col gap-4 text-left max-h-[85vh] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)]/60 pb-3.5">
              <h3 className="text-lg font-serif font-medium text-[var(--accent)]">
                {outlineModalTitle}
              </h3>
              <button
                onClick={() => {
                  playSound("click");
                  setIsOutlineModalOpen(false);
                }}
                className="text-[13px] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                Zamknij ✕
              </button>
            </div>
            <div className="overflow-y-auto scroll-region pr-1 flex-1 max-h-[60vh]">
              <span className="text-[13px] text-[var(--text-muted)] block mb-2.5">
                Modelowy konspekt i teza (wzorzec CKE)
              </span>
              <div className="space-y-1">{formatOutlineContent(outlineModalContent)}</div>
            </div>
            <p className="border-t border-[var(--border)]/50 pt-3 text-[13px] text-[var(--text-muted)] italic">
              Możesz zaznaczyć i skopiować ten plan do swojego notesu.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}