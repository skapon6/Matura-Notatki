// app/ocenianie-rozprawek/page.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import { getThemeClasses, CozyTheme } from "../lib/theme";
import { playSound } from "../lib/sounds";
import { AtmosphericEssayLoader } from "../components/AtmosphericEssayLoader";
import { useLofi } from "../context/LofiContext";

interface Match {
  start: number;
  end: number;
  annotation: any;
}

// Baza oficjalnych tematów maturalnych CKE (2023–2026)
const OFFICIAL_CKE_YEARS = [
  {
    year: "2026",
    formula: "Formuła 2023",
    topics: [
      { session: "Maj (Sesja główna)", number: "Temat 1", text: "Wpływ pracy na człowieka i na otaczającą go rzeczywistość." },
      { session: "Maj (Sesja główna)", number: "Temat 2", text: "Kiedy dla człowieka jest ważne, jak postrzegają go inni?" },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 1", text: "Rola tradycji i obyczaju w życiu zbiorowości." },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 2", text: "Samotność – wybór człowieka czy wynik okoliczności?" },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 1", text: "Co sprawia, że człowiek poświęca się dla drugiego człowieka?" },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 2", text: "Przeszłość jako inspiracja do działania." },
    ]
  },
  {
    year: "2025",
    formula: "Formuła 2023",
    topics: [
      { session: "Maj (Sesja główna)", number: "Temat 1", text: "Źródło nadziei w czasach trudnych dla człowieka." },
      { session: "Maj (Sesja główna)", number: "Temat 2", text: "Jak błędna ocena sytuacji wpływa na życie człowieka?" },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 1", text: "Dążenie do sprawiedliwości i jego konsekwencje dla jednostki i społeczeństwa." },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 2", text: "Wierność własnym zasadom w obliczu próby." },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 1", text: "Co sprawia, że człowiekowi łatwiej jest mierzyć się z życiowymi problemami?" },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 2", text: "Człowiek wobec upływu czasu i wobec śmierci." },
    ]
  },
  {
    year: "2024",
    formula: "Formuła 2023",
    topics: [
      { session: "Maj (Sesja główna)", number: "Temat 1", text: "Bunt i jego konsekwencje dla człowieka." },
      { session: "Maj (Sesja główna)", number: "Temat 2", text: "Jak relacja z drugą osobą kształtuje człowieka?" },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 1", text: "Trudne wybory moralne i ich wpływ na losy człowieka." },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 2", text: "Rola marzeń i ideałów w życiu jednostki." },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 1", text: "Co motywuje człowieka do przemiany?" },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 2", text: "Człowiek w poszukiwaniu prawdy o sobie i o świecie, w którym żyje." },
    ]
  },
  {
    year: "2023",
    formula: "Formuła 2023",
    topics: [
      { session: "Maj (Sesja główna)", number: "Temat 1", text: "Człowiek – istota pełna sprzeczności." },
      { session: "Maj (Sesja główna)", number: "Temat 2", text: "Co sprawia, że człowiek staje się dla drugiego człowieka bohaterem?" },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 1", text: "Różne postawy człowieka wobec cierpienia." },
      { session: "Czerwiec (Sesja dodatkowa)", number: "Temat 2", text: "Czym dla człowieka może być podróż?" },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 1", text: "Autentyczność i udawanie w relacjach międzyludzkich." },
      { session: "Sierpień (Sesja poprawkowa)", number: "Temat 2", text: "Wolność – dar, ale również odpowiedzialność." },
    ]
  }
];

const safeString = (val: any): string => {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (Array.isArray(val)) return val.map(safeString).join(", ");
  if (typeof val === "object") {
    try {
      return JSON.stringify(val);
    } catch {
      return "";
    }
  }
  return String(val);
};

const escapeHtml = (val: any): string => {
  const str = safeString(val);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

// 🌟 Bezpieczna funkcja escapowania znaków w wyrażeniach regularnych
const escapeRegex = (string: string) => {
  if (!string) return "";
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

export default function OcenianieRozprawekPage() {
  const router = useRouter();
  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");
  const currentTheme = getThemeClasses(cozyTheme);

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

  useEffect(() => {
    const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
    if (savedTheme) {
      setCozyTheme(savedTheme);
    }
  }, []);

  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [essayText, setEssayText] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGenerationMode, setIsGenerationMode] = useState(false);
  const [isGeneratedByAi, setIsGeneratedByAi] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [generatedContexts, setGeneratedContexts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"write" | "preview">("write");

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [essayText, activeTab]);

  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [activeYearTab, setActiveYearTab] = useState("2026");

  const [history, setHistory] = useState<any[]>([]);
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [topicSearch, setTopicSearch] = useState("");

  const triggerAlert = (message: string, type: "success" | "error" = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  };

  useEffect(() => {
    async function checkUserAndCredits() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          router.push("/");
          return;
        }
        setUser(session.user);
        await fetchUserProfile(session.user.id);
        await fetchUserHistory(session.user.id);
      } catch (err) {
        console.error(err);
        router.push("/");
      } finally {
        setCheckingAuth(false);
      }
    }
    checkUserAndCredits();
  }, [router]);

  async function fetchUserProfile(userId: string) {
    const { data } = await supabase
      .from("profiles")
      .select("subscription_status, essay_credits")
      .eq("id", userId)
      .single();
    
    if (data) setProfile(data);
  }

  async function fetchUserHistory(userId: string) {
    const { data, error } = await supabase
      .from("essay_evaluations")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    
    if (!error && data) setHistory(data);
  }

  const handleSelectCkeTopic = (topicText: string) => {
    setSelectedTopic(topicText);
    setIsTopicModalOpen(false);
    triggerAlert("Wstawiono oficjalny temat z bazy CKE! 📜", "success");
  };

  const handleAnalyze = async () => {
    if (isGeneratedByAi) {
      playSound("error");
      triggerAlert("Ta praca została wygenerowana jako wzorzec AI. Napisz własną rozprawkę!", "error");
      return;
    }
    if (!selectedTopic.trim()) {
      playSound("error");
      triggerAlert("Wprowadź temat rozprawki przed rozpoczęciem analizy!", "error");
      return;
    }

    const essayWords = essayText.split(/\s+/).filter(Boolean);
    const wordCount = essayWords.length;
    if (wordCount < 50) {
      playSound("error");
      triggerAlert("Rozprawka jest za krótka! Wklej co najmniej 50 słów.", "error");
      return;
    }

    if (!profile || profile.essay_credits <= 0) {
      playSound("error");
      triggerAlert("Brak wolnych kredytów na ocenę! Doładuj kredyty lub kup nowy pakiet.", "error");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisResult(null);
    setActiveTab("write");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 150000); // 2,5 min bezpieczny limit

    try {
      const response = await fetch("/api/analyze-essay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          topic: selectedTopic,
          essayText: essayText,
        }),
      });

      const rawText = await response.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!response.ok || !data) {
        throw new Error(
          data?.error ||
            (response.status === 504
              ? "Serwer AI potrzebował zbyt dużo czasu na odpowiedź. Spróbuj ponownie za chwilę."
              : "Wystąpił chwilowy błąd serwera podczas analizy. Spróbuj ponownie.")
        );
      }

      setProfile((prev: any) => ({ ...prev, essay_credits: data.newCredits }));
      setAnalysisResult(data.analysisResult);
      setActiveTab("preview");

      playSound("success");
      
      if (user) await fetchUserHistory(user.id);
      triggerAlert("Analiza ukończona pomyślnie! Pobrano 1 kredyt.", "success");

    } catch (err: any) {
      console.error("Błąd analizy:", err);
      playSound("error");
      if (err?.name === "AbortError") {
        triggerAlert("Przekroczono czas oczekiwania na odpowiedź AI. Spróbuj ponownie — jeśli token został pobrany, wróci na konto.", "error");
      } else {
        triggerAlert(err.message || "Błąd serwera. Spróbuj ponownie.", "error");
      }
    } finally {
      clearTimeout(timeoutId);
      setIsAnalyzing(false);
    }
  };

  const handleGenerateEssay = async () => {
    if (!selectedTopic.trim()) {
      playSound("error");
      triggerAlert("Wprowadź temat rozprawki!", "error");
      return;
    }
    if (!profile || profile.essay_credits <= 0) {
      playSound("error");
      triggerAlert("Brak wolnych kredytów! Doładuj kredyty lub kup nowy pakiet.", "error");
      return;
    }

    setIsGenerating(true);
    setGeneratedContexts([]);
    setAnalysisResult(null);

    try {
      const response = await fetch("/api/generate-essay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: selectedTopic }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Błąd generowania.");

      setProfile((prev: any) => ({ ...prev, essay_credits: data.newCredits }));
      setEssayText(data.essayText);
      setIsGeneratedByAi(true);
      if (data.alternativeContexts) setGeneratedContexts(data.alternativeContexts);
      setIsGenerationMode(false);
      setActiveTab("write");
      playSound("success");
      triggerAlert("Wygenerowano rozprawkę! Pobrano 1 kredyt.", "success");

    } catch (err: any) {
      playSound("error");
      triggerAlert(err.message || "Błąd generowania.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const loadFromHistory = (item: any) => {
    setSelectedTopic(item.topic);
    setEssayText(item.essay_text);
    setAnalysisResult(item.analysis_result);
    setGeneratedContexts([]);
    setIsGenerationMode(false);
    setIsGeneratedByAi(false);
    setActiveTab("preview");
    playSound("success");
    triggerAlert("Wczytano pracę z historii (0 kredytów)! 🎉", "success");
  };

  // 🎯 KULOODPORNY RENDERER PODŚWIETLEŃ
  const renderHighlightedText = () => {
    try {
      if (!analysisResult) {
        return <p className="whitespace-pre-wrap leading-relaxed font-serif text-base sm:text-lg">{essayText}</p>;
      }

      const rawAnnotations = Array.isArray(analysisResult.annotations)
        ? analysisResult.annotations
        : typeof analysisResult.annotations === "object" && analysisResult.annotations !== null
        ? Object.values(analysisResult.annotations)
        : [];

      if (rawAnnotations.length === 0) {
        return (
          <>
            <div className="mb-4 p-3 bg-red-950/30 border border-red-900/50 rounded-xl text-xs text-red-400 leading-relaxed">
              ⚠️ <strong>Informacja od systemu:</strong> Model AI przyznał punktację i zidentyfikował błędy, ale z powodu błędu formatowania pominął ich dokładną lokalizację w tekście. Przeczytaj uważnie podsumowanie krytyka w prawym panelu.
            </div>
            <p className="whitespace-pre-wrap leading-loose text-stone-300 font-sans text-base sm:text-lg font-serif">{essayText}</p>
          </>
        );
      }

      const matches: Match[] = [];

      rawAnnotations.forEach((anno: any) => {
        if (!anno) return;
        const origText = safeString(anno.original).trim();
        if (!origText) return;

        let cleanOrig = origText
          .replace(/^[„"'\s«.,!?…()[\]{}]+|[”"'\s».,!?…()[\]{}]+$/g, "")
          .trim();
        if (!cleanOrig) return;

        let found = false;

        // KROK 1: Próba dopasowania bezpośredniego
        try {
          const escapedDirect = escapeRegex(cleanOrig)
            .replace(/[-–—]/g, "[-–—]")
            .replace(/\s+/g, "[\\s\\n\\r\\u00A0\t]+");

          const directRegex = new RegExp(escapedDirect, "gi");
          let match: RegExpExecArray | null;
          let count = 0;

          while ((match = directRegex.exec(essayText)) !== null && count < 50) {
            matches.push({
              start: match.index,
              end: match.index + match[0].length,
              annotation: anno
            });
            if (match[0].length === 0) directRegex.lastIndex++;
            count++;
            found = true;
          }
        } catch {}

        // KROK 2: Dopasowanie elastyczne słów
        if (!found) {
          try {
            const words = cleanOrig.split(/[\s\W]+/).filter((w: string) => w.length > 1);
            if (words.length > 0) {
              const wordsRegexStr = words.map((w: string) => escapeRegex(w)).join("[\\s\\W]{1,15}");
              const relaxedRegex = new RegExp(wordsRegexStr, "gi");

              let match: RegExpExecArray | null;
              let count = 0;
              while ((match = relaxedRegex.exec(essayText)) !== null && count < 30) {
                matches.push({
                  start: match.index,
                  end: match.index + match[0].length,
                  annotation: anno
                });
                if (match[0].length === 0) relaxedRegex.lastIndex++;
                count++;
                found = true;
              }
            }
          } catch (e) {
            console.warn("Błąd elastycznego dopasowania adnotacji:", e);
          }
        }
      });

      if (matches.length === 0) {
        return (
          <>
            <div className="mb-4 p-3 bg-red-950/30 border border-red-900/50 rounded-xl text-xs text-red-400 leading-relaxed">
              ⚠️ <strong>Informacja od systemu:</strong> Zlokalizowanie błędów w tekście nie powiodło się. Szczegółowy opis błędów znajdziesz w podsumowaniu prawego panelu.
            </div>
            <p className="whitespace-pre-wrap leading-loose text-stone-300 font-sans text-base sm:text-lg font-serif">{essayText}</p>
          </>
        );
      }

      matches.sort((a, b) => a.start - b.start || b.end - a.end);

      interface ErrorCluster {
        start: number;
        end: number;
        annotations: any[];
      }

      const clusters: ErrorCluster[] = [];

      for (const m of matches) {
        if (clusters.length === 0) {
          clusters.push({ start: m.start, end: m.end, annotations: [m.annotation] });
          continue;
        }

        const lastCluster = clusters[clusters.length - 1];
        if (m.start < lastCluster.end) {
          lastCluster.end = Math.max(lastCluster.end, m.end);
          const isDuplicate = lastCluster.annotations.some(
            (a) => safeString(a.type) === safeString(m.annotation.type) && safeString(a.explanation) === safeString(m.annotation.explanation)
          );
          if (!isDuplicate) lastCluster.annotations.push(m.annotation);
        } else {
          clusters.push({ start: m.start, end: m.end, annotations: [m.annotation] });
        }
      }

      let resultHtml = "";
      let currentIdx = 0;

      clusters.forEach((cluster) => {
        resultHtml += escapeHtml(essayText.substring(currentIdx, cluster.start));

        const clusterRawText = essayText.substring(cluster.start, cluster.end);
        const clusterEscapedText = escapeHtml(clusterRawText);
        const isMultiError = cluster.annotations.length > 1;

        let colorClass = "bg-red-950/50 text-red-200 border-b-2 border-red-500";
        if (isMultiError) {
          colorClass = "bg-red-950/40 text-amber-200 border-b-2 border-dashed border-amber-400";
        } else {
          const type = safeString(cluster.annotations[0]?.type).toLowerCase();
          if (type.includes("rzecz")) colorClass = "bg-amber-950/50 text-amber-200 border-b-2 border-amber-500";
          else if (type.includes("język")) colorClass = "bg-blue-950/50 text-blue-200 border-b-2 border-blue-500";
          else if (type.includes("orto")) colorClass = "bg-purple-950/50 text-purple-200 border-b-2 border-purple-500";
        }

        let tooltipContent = "";
        if (isMultiError) {
          tooltipContent += `<div class="font-bold text-[10px] uppercase tracking-wider text-amber-400 mb-2 pb-1 border-b border-stone-800 flex items-center justify-between"><span>⚠️ Zbieg błędów (${cluster.annotations.length}):</span><span class="text-[9px] text-stone-500 lowercase">w tym fragmencie</span></div>`;
        }

        cluster.annotations.forEach((anno: any, aIdx: number) => {
          const explanation = escapeHtml(anno?.explanation || "");
          const replacement = escapeHtml(anno?.replacement || "");
          const typeStr = safeString(anno?.type || "Błąd").toLowerCase();

          let badgeColor = "text-amber-400";
          if (typeStr.includes("język")) badgeColor = "text-blue-400";
          else if (typeStr.includes("orto")) badgeColor = "text-purple-400";
          else if (typeStr.includes("interp")) badgeColor = "text-red-400";

          tooltipContent += `<div class="${aIdx > 0 ? "pt-2 mt-2 border-t border-stone-800/80" : ""}"><div class="flex items-center justify-between mb-0.5"><strong class="${badgeColor} text-[10px] tracking-wider uppercase font-mono">Błąd ${escapeHtml(anno?.type)}:</strong></div><p class="text-stone-300 text-[11px] leading-relaxed my-0.5 whitespace-normal">${explanation}</p>${replacement ? `<span class="text-emerald-400 font-semibold block text-[10.5px] mt-1 whitespace-normal">✓ Poprawnie: ${replacement}</span>` : ""}</div>`;
        });

        const countBadge = isMultiError 
          ? `<span class="inline-flex items-center justify-center text-[9px] font-bold bg-amber-500 text-stone-950 rounded-full w-4 h-4 ml-1 select-none align-middle font-mono shadow-sm">${cluster.annotations.length}</span>` 
          : "";

        resultHtml += `<span class="${colorClass} relative group inline font-medium cursor-help rounded-sm px-1 py-0.5">${clusterEscapedText}${countBadge}<span class="invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-80 max-w-[88vw] bg-[#161210] border border-stone-800 text-stone-300 text-[11px] p-3.5 rounded-2xl shadow-2xl z-50 leading-relaxed font-sans font-normal backdrop-blur-md whitespace-normal block text-left">${tooltipContent}</span></span>`;

        currentIdx = cluster.end;
      });

      resultHtml += escapeHtml(essayText.substring(currentIdx));

      return (
        <div 
          dangerouslySetInnerHTML={{ __html: resultHtml }} 
          className="whitespace-pre-wrap leading-loose text-stone-300 font-sans text-base sm:text-lg font-serif"
        />
      );
    } catch (err) {
      console.error("Awaryjny fallback podświetlania:", err);
      return <p className="whitespace-pre-wrap leading-relaxed text-stone-300 font-sans text-base sm:text-lg font-serif">{essayText}</p>;
    }
  };

  if (checkingAuth) {
    return (
      <div
        data-theme={cozyTheme}
        className="min-h-dvh bg-[var(--bg)] text-[var(--text-muted)] flex items-center justify-center p-8"
      >
        <p className="text-base font-serif italic">Łączenie z modułem analizy...</p>
      </div>
    );
  }

  const creditsRemaining = profile?.essay_credits ?? 0;
  const currentWordCount = essayText.split(/\s+/).filter(Boolean).length;
  const currentYearData = OFFICIAL_CKE_YEARS.find(y => y.year === activeYearTab);

  const detailsArray = Array.isArray(analysisResult?.details)
    ? analysisResult.details
    : typeof analysisResult?.details === "object" && analysisResult?.details !== null
    ? Object.entries(analysisResult.details).map(([k, v]: [string, any]) => ({
        criterion: k,
        points: safeString(v?.points || v?.score || ""),
        comment: typeof v === "string" ? v : safeString(v?.comment || JSON.stringify(v))
      }))
    : [];

  return (
    <div
      data-theme={cozyTheme}
      className="relative min-h-dvh flex flex-col transition-colors duration-300 bg-[var(--bg)] text-[var(--text)] font-sans overflow-x-clip"
    >
      <div className="lofi-vignette" aria-hidden="true" />
      <div className="lofi-grain" aria-hidden="true" />

      <div className="relative z-10 flex flex-col min-h-dvh">
        {/* NAGŁÓWEK MODUŁU */}
        <header className="sticky top-0 z-40 border-b border-[var(--border)]/60 bg-[var(--bg)]/95 backdrop-blur-md shadow-[0_6px_24px_rgba(10,7,5,0.35)] transition-colors duration-300 w-full">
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
                Rozprawki AI
              </h1>
            </div>

            <h1 className="hidden md:block text-xl font-serif font-medium tracking-tight text-[var(--text)] select-none">
              Asystent Rozprawek AI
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

        <div className="flex-1 flex flex-col items-center px-4 sm:px-6 py-6 w-full">
          {notification && (
            <div
              className={`fixed top-20 right-6 z-50 px-5 py-3.5 rounded-[16px] border shadow-xl backdrop-blur-md max-w-sm ${
                notification.type === "success"
                  ? "bg-[var(--surface)] border-[var(--accent-2)]/60 text-[var(--text)]"
                  : "bg-[var(--surface)] border-[var(--danger)]/60 text-[var(--text)]"
              }`}
            >
              <p className="text-[13px] font-medium leading-relaxed">{notification.message}</p>
            </div>
          )}

          {/* MODAL TEMATÓW CKE */}
          {isTopicModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-sm">
              <div className="fixed inset-0" onClick={() => setIsTopicModalOpen(false)} />
              <div className="cozy-card relative rounded-[24px] p-6 sm:p-7 max-w-3xl w-full flex flex-col gap-5 max-h-[90vh] overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border)]/60 pb-4 gap-4">
                  <div>
                    <h3 className="text-xl font-serif font-medium text-[var(--text)]">
                      Baza oficjalnych tematów CKE
                    </h3>
                    <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                      Wybierz gotowy temat maturalny do analizy
                    </p>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <input
                      type="text"
                      placeholder="Szukaj (np. bunt, praca)..."
                      value={topicSearch}
                      onChange={(e) => setTopicSearch(e.target.value)}
                      className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[12px] py-2 pl-3.5 pr-8 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)]/70 focus:outline-none focus:border-[var(--accent)]"
                    />
                    {topicSearch && (
                      <button
                        onClick={() => setTopicSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] text-[13px] cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                {!topicSearch && (
                  <div className="flex items-center justify-between gap-2 overflow-x-auto pb-2 border-b border-[var(--border)]/50">
                    <div className="flex gap-2">
                      {OFFICIAL_CKE_YEARS.map((y) => (
                        <button
                          key={y.year}
                          onClick={() => setActiveYearTab(y.year)}
                          className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-all shrink-0 cursor-pointer active:scale-[0.98] ${
                            activeYearTab === y.year
                              ? "bg-[var(--accent)] text-[var(--bg)] font-semibold shadow-[var(--shadow-pill-active)]"
                              : "bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                          }`}
                        >
                          Matura {y.year}
                        </button>
                      ))}
                    </div>
                    <span className="text-[13px] text-[var(--text-muted)] hidden md:inline-block">
                      {currentYearData?.formula}
                    </span>
                  </div>
                )}

                <div className="flex flex-col gap-5 overflow-y-auto scroll-region pr-1 max-h-[60vh]">
                  {topicSearch ? (
                    <div className="space-y-4">
                      <p className="text-[13px] text-[var(--text-muted)]">
                        Wyniki dla frazy: <strong className="text-[var(--accent)]">„{topicSearch}”</strong>
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {OFFICIAL_CKE_YEARS.flatMap(y => y.topics.map(t => ({ ...t, year: y.year })))
                          .filter(t => t.text.toLowerCase().includes(topicSearch.toLowerCase()))
                          .map((t, idx) => (
                            <div
                              key={idx}
                              onClick={() => handleSelectCkeTopic(t.text)}
                              className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 hover:border-[var(--accent)]/50 transition-all cursor-pointer flex flex-col justify-between gap-2.5"
                            >
                              <span className="text-[13px] text-[var(--accent)] font-medium">
                                Matura {t.year} · {t.session.split(" ")[0]}
                              </span>
                              <p className="text-[14px] text-[var(--text)] font-serif leading-[1.6]">„{t.text}”</p>
                            </div>
                          ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {[
                        { key: "Maj", label: "Sesja główna (Maj)" },
                        { key: "Czerwiec", label: "Sesja dodatkowa (Czerwiec)" },
                        { key: "Sierpień", label: "Sesja poprawkowa (Sierpień)" },
                      ].map((sess) => {
                        const list = currentYearData?.topics.filter((t) => t.session.includes(sess.key)) || [];
                        if (list.length === 0) return null;
                        return (
                          <div key={sess.key}>
                            <h4 className="text-[13px] font-medium text-[var(--accent)] mb-2.5 px-1">
                              {sess.label}
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {list.map((t, idx) => (
                                <div
                                  key={idx}
                                  onClick={() => handleSelectCkeTopic(t.text)}
                                  className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 hover:border-[var(--accent)]/50 transition-all cursor-pointer flex flex-col justify-between gap-2"
                                >
                                  <span className="text-[13px] text-[var(--text-muted)]">{t.number}</span>
                                  <p className="text-[14px] text-[var(--text)] font-serif leading-[1.6]">„{t.text}”</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="border-t border-[var(--border)]/60 pt-3.5 flex justify-between items-center text-[13px] text-[var(--text-muted)]">
                  <span>Oficjalne arkusze CKE</span>
                  <button
                    onClick={() => setIsTopicModalOpen(false)}
                    className="px-4 py-1.5 rounded-full bg-[var(--surface-2)] hover:text-[var(--text)] border border-[var(--border)]/70 transition-colors cursor-pointer"
                  >
                    Zamknij
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* KARTA GŁÓWNA */}
          <div className="cozy-card max-w-[1200px] w-full rounded-[24px] p-6 sm:p-8 mt-2 mb-10 flex flex-col gap-6">
            <div className="p-4 rounded-[16px] bg-[var(--surface-2)] border border-[var(--border)]/60 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[14px] font-medium text-[var(--text)]">Stan Twojego konta</p>
                <p className="text-[13px] text-[var(--text-muted)] hidden sm:block">
                  Każda analiza lub wygenerowanie wzorca pobiera 1 token.
                </p>
              </div>
              <span className="text-[13px] font-medium tabular-nums px-3.5 py-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[var(--accent)]">
                Pozostało ocen: {creditsRemaining}
              </span>
            </div>

            {/* SIATKA: 8 KOLUMN NA EDYTOR, 4 KOLUMNY NA WYNIKI */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
              <div className="lg:col-span-8 flex flex-col gap-5">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <label className="text-[13px] font-medium text-[var(--text-muted)]">
                      Temat Twojej rozprawki
                    </label>

                    <button
                      type="button"
                      onClick={() => setIsTopicModalOpen(true)}
                      disabled={isAnalyzing || isGenerating || analysisResult !== null}
                      className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)]/70 hover:border-[var(--accent)]/50 text-[var(--accent)] text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Wybierz z bazy CKE (2023–2026) ▾
                    </button>
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Wpisz temat rozprawki lub wybierz z bazy CKE..."
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    disabled={isAnalyzing || isGenerating || analysisResult !== null}
                    className="w-full bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[18px] p-5 text-lg sm:text-xl text-[var(--text)] font-serif font-medium leading-relaxed placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors resize-none min-h-[92px]"
                  />
                </div>

                {/* TRYB WYBORU GENEROWANIA ROZPRAWKI */}
                <div
                  onClick={() => {
                    if (isAnalyzing || isGenerating || analysisResult !== null) return;
                    const newState = !isGenerationMode;
                    setIsGenerationMode(newState);
                    if (newState) {
                      setEssayText("");
                      setGeneratedContexts([]);
                      setAnalysisResult(null);
                      setIsGeneratedByAi(false);
                    }
                  }}
                  className={`flex items-center gap-3.5 p-4 rounded-[16px] border transition-all duration-200 cursor-pointer select-none ${
                    isGenerationMode
                      ? "bg-[var(--accent-soft)] border-[var(--accent)]/50"
                      : "bg-[var(--surface-2)]/70 border-[var(--border)]/60 hover:bg-[var(--surface-2)]"
                  } ${(isAnalyzing || isGenerating || analysisResult !== null) ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
                      isGenerationMode
                        ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--bg)]"
                        : "bg-[var(--surface)] border-[var(--border)]"
                    }`}
                  >
                    {isGenerationMode && (
                      <svg className="w-3.5 h-3.5 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className={`text-[14px] font-medium ${isGenerationMode ? "text-[var(--accent)]" : "text-[var(--text)]"}`}>
                      Tryb generowania wzorca przez AI
                    </span>
                    <p className="text-[13px] text-[var(--text-muted)] leading-[1.6]">
                      Zamiast oceniać Twoją pracę, asystent napisze dla Ciebie przykładową rozprawkę maturalną na ten temat.
                    </p>
                  </div>
                </div>

                {analysisResult && (
                  <div className="flex border-b border-[var(--border)]/60 gap-2">
                    <button
                      onClick={() => setActiveTab("write")}
                      className={`px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                        activeTab === "write"
                          ? "text-[var(--accent)] border-b-2 border-[var(--accent)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      Edytor tekstu (zablokowany)
                    </button>
                    <button
                      onClick={() => setActiveTab("preview")}
                      className={`px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                        activeTab === "preview"
                          ? "text-[var(--accent-2)] border-b-2 border-[var(--accent-2)]"
                          : "text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      Podgląd korekt i błędów
                    </button>
                  </div>
                )}

                {activeTab === "write" ? (
                  <div>
                    <textarea
                      ref={textareaRef}
                      placeholder={
                        isGenerationMode
                          ? "Tryb generowania jest włączony. Wpisz temat powyżej i kliknij przycisk generowania."
                          : "Wklej tutaj treść swojej rozprawki (minimum 50 słów)..."
                      }
                      value={essayText}
                      onChange={(e) => {
                        setEssayText(e.target.value);
                        setIsGeneratedByAi(false);
                        e.target.style.height = "auto";
                        e.target.style.height = `${e.target.scrollHeight}px`;
                      }}
                      disabled={isAnalyzing || isGenerating || isGenerationMode || analysisResult !== null}
                      className="w-full min-h-[380px] bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[18px] p-6 sm:p-7 text-base sm:text-lg text-[var(--text)] font-serif leading-[1.75] placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--accent)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors resize-none overflow-hidden"
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[13px] text-[var(--text-muted)] mt-2.5 px-1 gap-1">
                      <span className={essayText.length > 10000 ? "text-[var(--danger)] font-medium" : ""}>
                        Znaków: <strong className="tabular-nums text-[var(--text)]">{essayText.length}</strong> / 10 000
                      </span>
                      <span
                        className={
                          currentWordCount < 300
                            ? "text-[var(--accent)]"
                            : currentWordCount > 1500
                              ? "text-[var(--danger)] font-medium"
                              : "text-[var(--accent-2)] font-medium"
                        }
                      >
                        Słów: <strong className="tabular-nums">{currentWordCount}</strong> / 1500
                        {currentWordCount < 300 && (
                          <span className="ml-1.5 text-[var(--text-muted)]">(min. 300 wymagane do CKE)</span>
                        )}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[var(--surface-2)] border border-[var(--border)]/75 rounded-[18px] p-6 min-h-[380px]">
                    <div className="mb-5 border-b border-[var(--border)]/50 pb-3 flex justify-between items-center text-[13px]">
                      <span className="text-[var(--accent-2)] font-medium">Zweryfikowana treść</span>
                      <span className="text-[var(--text-muted)]">Najedź kursorem na zaznaczony błąd</span>
                    </div>
                    {renderHighlightedText()}
                  </div>
                )}

                {/* PRZYCISKI AKCJI */}
                {analysisResult ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      setAnalysisResult(null);
                      setEssayText("");
                      setSelectedTopic("");
                      setIsGeneratedByAi(false);
                      setActiveTab("write");
                      playSound("success");
                      triggerAlert("Zresetowano edytor. Możesz wpisać nową rozprawkę.", "success");
                    }}
                    className="w-full py-3.5 px-5 rounded-full bg-[var(--surface-2)] hover:bg-[var(--surface-note-hover)] border border-[var(--border)] hover:border-[var(--accent)]/50 text-[var(--text)] font-semibold text-sm transition-all duration-200 active:scale-[0.98] cursor-pointer mt-1"
                  >
                    Zresetuj edytor i napisz nową rozprawkę
                  </button>
                ) : isGenerationMode ? (
                  <button
                    onClick={handleGenerateEssay}
                    disabled={isAnalyzing || isGenerating}
                    className="w-full py-3.5 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-sm transition-all duration-200 active:scale-[0.98] cursor-pointer disabled:opacity-50 mt-1"
                  >
                    {isGenerating ? "Trwa generowanie rozprawki..." : "Generuj przykładową rozprawkę (1 token)"}
                  </button>
                ) : (
                  <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || isGenerating}
                    className="w-full py-3.5 px-5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold text-sm transition-all duration-200 active:scale-[0.98] cursor-pointer disabled:opacity-50 mt-1"
                  >
                    {isAnalyzing ? "Asystent analizuje rozprawkę..." : "Przeanalizuj rozprawkę (1 token)"}
                  </button>
                )}

                {(isAnalyzing || isGenerating) && (
                  <div className="p-4 rounded-[16px] bg-[var(--accent-soft)] border border-[var(--accent)]/35 text-[13px] text-[var(--text-muted)] leading-[1.65]">
                    <strong className="text-[var(--accent)] font-medium">
                      {isAnalyzing ? "Asystent analizuje Twoje wypracowanie." : "Trwa generowanie przykładowej rozprawki."}{" "}
                      Nie odświeżaj tej strony.
                    </strong>{" "}
                    W przypadku błędu połączenia token zostanie automatycznie zwrócony na Twoje konto.
                  </div>
                )}
              </div>

              {/* PRAWA KOLUMNA: RAPORT AI */}
              <div className="lg:col-span-4 flex flex-col gap-5">
                {isAnalyzing || isGenerating ? (
                  <div className="rounded-[20px] border border-[var(--border)]/60 bg-[var(--surface-2)]/60 p-5 flex flex-col justify-center items-center text-center min-h-[380px]">
                    <AtmosphericEssayLoader />
                  </div>
                ) : analysisResult ? (
                  <div className="rounded-[20px] border border-[var(--border)]/70 bg-[var(--surface-2)] p-6 flex flex-col gap-4 sticky top-24 max-h-[82vh] overflow-y-auto scroll-region">
                    <div className="flex items-center justify-between border-b border-[var(--border)]/60 pb-4">
                      <h3 className="text-[13px] font-medium text-[var(--text-muted)]">Wynik analizy</h3>
                      <span className="text-4xl font-serif font-medium tabular-nums text-[var(--accent-2)]">
                        {safeString(analysisResult.score || "0/35")}
                      </span>
                    </div>

                    {detailsArray.length === 0 ? (
                      <div className="p-4 bg-[var(--danger-soft)] border border-[var(--danger)]/40 rounded-[14px] text-[13px] text-[var(--danger)] text-center leading-relaxed">
                        Wystąpił błąd w generowaniu opisu punktów. Zresetuj edytor i spróbuj ponownie.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {detailsArray.map((detail: any, i: number) => (
                          <div key={i} className="text-[13px] border-b border-[var(--border)]/45 pb-3.5 last:border-none">
                            <div className="flex justify-between font-medium text-[var(--text)] mb-1">
                              <span>{safeString(detail.criterion)}</span>
                              <span className="text-[var(--accent)] tabular-nums font-semibold">
                                {safeString(detail.points)}
                              </span>
                            </div>
                            <p className="text-[var(--text-muted)] leading-[1.6]">{safeString(detail.comment)}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {analysisResult.summary && (
                      <div className="border-t border-[var(--border)]/60 pt-4">
                        <h4 className="text-[13px] font-medium text-[var(--accent)] mb-1.5">
                          Podsumowanie krytyka
                        </h4>
                        <p className="text-[13px] text-[var(--text)] italic leading-[1.65]">
                          {safeString(analysisResult.summary)}
                        </p>
                      </div>
                    )}

                    <div className="p-3.5 rounded-[14px] bg-[var(--surface)] border border-[var(--border)]/60 text-[13px] text-[var(--text-muted)] leading-[1.6]">
                      <strong className="text-[var(--text)] font-medium">Uwaga:</strong> Asystent ocenia bardzo rygorystycznie według wytycznych CKE. Rzeczywista punktacja na egzaminie może być wyższa; traktuj tę analizę jako wymagający trening.
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[20px] border border-dashed border-[var(--border)] bg-[var(--surface-2)]/40 p-6 text-center h-full flex flex-col items-center justify-center min-h-[380px]">
                    <p className="font-hand text-2xl text-[var(--text)]">
                      Raport CKE pojawi się tutaj.
                    </p>
                    <p className="text-[13px] text-[var(--text-muted)] mt-2 max-w-[230px] leading-[1.65]">
                      Po kliknięciu przycisku oceny zobaczysz szczegółową punktację i uwagi do pracy.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* HISTORIA PRAC */}
            {history.length > 0 && (
              <div className="border-t border-[var(--border)]/60 pt-7 mt-2">
                <h3 className="text-lg font-serif font-medium text-[var(--text)] mb-4">
                  Historia Twoich prac i ocen{" "}
                  <span className="text-[var(--text-muted)] tabular-nums font-normal">({history.length})</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[340px] overflow-y-auto scroll-region pr-1">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => loadFromHistory(item)}
                      className="cozy-note-card p-4 sm:p-5 rounded-[18px] cursor-pointer flex justify-between items-center gap-4 group"
                    >
                      <div className="flex flex-col gap-1 min-w-0">
                        <h4 className="text-[15px] font-serif font-medium text-[var(--text)] truncate group-hover:text-[var(--accent)] transition-colors">
                          {safeString(item.topic)}
                        </h4>
                        <span className="text-[13px] text-[var(--text-muted)] tabular-nums">
                          {new Date(item.created_at).toLocaleDateString("pl-PL")}
                        </span>
                      </div>
                      <span className="text-base font-serif font-medium tabular-nums text-[var(--accent-2)] bg-[var(--accent-2-soft)] border border-[var(--accent-2)]/35 px-3 py-1 rounded-full shrink-0">
                        {safeString(item.score)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}