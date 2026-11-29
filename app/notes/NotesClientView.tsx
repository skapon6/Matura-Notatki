// app/notes/NotesClientView.tsx
"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { playSound } from "../lib/sounds";
import { useLofi } from "../context/LofiContext";
import { getThemeClasses, CozyTheme } from "../lib/theme";
import { CozyNotification } from "../components/CozyNotification";
import { CozyGlowCard } from "../components/CozyGlowCard";

export default function NotesClientView({ initialNotes }: { initialNotes: any[] }) {
  const router = useRouter();
  const [cozyTheme, setCozyTheme] = useState<CozyTheme>("library");
  const currentTheme = getThemeClasses(cozyTheme);

  // 🌟 Dynamiczne wczytywanie i natychmiastowe reagowanie na zmianę motywu
  useEffect(() => {
    const handleThemeUpdate = () => {
      const savedTheme = localStorage.getItem("app_theme") as CozyTheme;
      if (savedTheme) {
        setCozyTheme(savedTheme);
      }
    };

    handleThemeUpdate();
    window.addEventListener("storage", handleThemeUpdate);
    return () => window.removeEventListener("storage", handleThemeUpdate);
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
  const [hasAccess, setHasAccess] = useState(false);
  const [notes] = useState<any[]>(initialNotes);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEra, setSelectedEra] = useState("Wszystkie");
  const [selectedType, setSelectedType] = useState<"all" | "lektura" | "epoka" | "pomocnik">("all");
  const [showOnlyFree, setShowOnlyFree] = useState(false);
  const [readFilter, setReadFilter] = useState<"all" | "read" | "unread">("all");
  const [readNotes, setReadNotes] = useState<number[]>([]);

  const [cozyNotification, setCozyNotification] = useState<{
    message: string; type: "success" | "error" | "info";
  } | null>(null);

  const eras = [
    "Wszystkie", "Antyk", "Średniowiecze", "Renesans", "Barok", "Oświecenie", "Romantyzm", "Pozytywizm", "Młoda Polska", "Dwudziestolecie", "Wojna i Okupacja", "Współczesność",
  ];

  useEffect(() => {
    async function checkUser() {
      const stored = localStorage.getItem("read_notes");
      if (stored) {
        try { setReadNotes(JSON.parse(stored)); } catch (e) {}
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        const { data: profileData } = await supabase
          .from('profiles')
          .select('subscription_status, expires_at, read_notes')
          .eq('id', session.user.id)
          .single();

        if (profileData) {
          const activeStatuses = ['mini', 'medium', 'premium', 'admin', 'paid'];
          const isStatusActive = activeStatuses.includes(profileData.subscription_status);
          const isExpired = profileData.expires_at ? new Date().getTime() > new Date(profileData.expires_at).getTime() : false;
          if (isStatusActive && !isExpired) setHasAccess(true);

          if (profileData.read_notes && Array.isArray(profileData.read_notes)) {
            setReadNotes(profileData.read_notes);
            localStorage.setItem("read_notes", JSON.stringify(profileData.read_notes));
          }
        }
      }
    }
    checkUser();
  }, []);

  const toggleReadNote = async (noteId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const isCurrentlyRead = readNotes.includes(noteId);
    const updatedReads = isCurrentlyRead
      ? readNotes.filter((id) => id !== noteId)
      : [...readNotes, noteId];

    setReadNotes(updatedReads);
    localStorage.setItem("read_notes", JSON.stringify(updatedReads));
    if (!isCurrentlyRead) {
      try { playSound("success"); } catch (_) {}
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await supabase
          .from('profiles')
          .update({ read_notes: updatedReads })
          .eq('id', session.user.id);
      }
    } catch (err) {
      console.error("Błąd zapisu:", err);
    }
  };

  const getNoteDescription = (note: any) => {
    const content = note.content;
    if (!content) return "";
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      const first = content[0];
      if (typeof first === "string") return first;
      if (first && (first.content || first.text)) return first.content || first.text;
    }
    return "";
  };

  const getBottomLeftMetadata = (note: any) => {
    if (note.updated_at || note.created_at) {
      try {
        const date = new Date(note.updated_at || note.created_at);
        return `Aktualizacja: ${date.toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" })}`;
      } catch (_) {}
    }
    const titleLower = (note.title || "").toLowerCase();
    if (note.type === "lektura") {
      const pewniaki = ["lalka", "wesele", "dziady", "kordian", "potop", "przedwiośnie", "treny", "makbet", "skąpiec", "granica"];
      return pewniaki.some(p => titleLower.includes(p)) ? "Pewniak maturalny" : "Lektura obowiązkowa";
    }
    if (note.type === "epoka") return "Kontekst epoki";
    return "Pomocnik naukowy";
  };

  // Filtrowanie
  const filteredNotes = notes.filter((note) => {
    if (!hasAccess && showOnlyFree && !note.is_free) return false;
    if (readFilter === "read" && !readNotes.includes(note.id)) return false;
    if (readFilter === "unread" && readNotes.includes(note.id)) return false;

    if (selectedType !== "all") {
      if (selectedType === "pomocnik") {
        if (note.type === "epoka" || note.type === "lektura") return false;
      } else if (note.type !== selectedType) {
        return false;
      }
    }

    if (selectedEra !== "Wszystkie") {
      const eraMatch = note.era?.toLowerCase() === selectedEra.toLowerCase();
      const specialMatch =
        (selectedEra === "Dwudziestolecie" && note.era?.toLowerCase().includes("międzywojenne")) ||
        (selectedEra === "Współczesność" && note.era?.toLowerCase().includes("współczesność"));
      if (!eraMatch && !specialMatch) return false;
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const titleMatch = note.title?.toLowerCase().includes(query);
      const eraMatch = note.era?.toLowerCase().includes(query);
      const chipsMatch = Array.isArray(note.chips) && note.chips.some((chip: string) => chip.toLowerCase().includes(query));
      return titleMatch || eraMatch || chipsMatch;
    }
    return true;
  });

  const sortedNotes = [...filteredNotes].sort((a, b) => {
    if (!hasAccess) {
      if (a.is_free && !b.is_free) return -1;
      if (!a.is_free && b.is_free) return 1;
    }
    return 0;
  });

  const pillClass = (active: boolean, compact = false) =>
    `text-[13px] ${compact ? "px-2.5 py-0.5" : "px-3 py-1"} rounded-full transition-all duration-200 active:scale-[0.98] cursor-pointer ${
      active
        ? "bg-[var(--accent)] text-[var(--bg)] font-semibold shadow-[var(--shadow-pill-active)] translate-y-[0.5px]"
        : "bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
    }`;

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
                Notatki ({notes.length})
              </h1>
            </div>

            <h1 className="hidden md:block text-xl font-serif font-medium tracking-tight text-[var(--text)] select-none">
              Wszystkie Notatki Maturalne{" "}
              <span className="text-[var(--text-muted)] tabular-nums font-normal">({notes.length})</span>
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
                <span className="truncate max-w-[100px] md:max-w-[130px]">
                  {lofiTracks[currentTrackIndex]?.name || "Cozy Lofi 1"}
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

        {/* GŁÓWNY PANEL FILTROWANIA */}
        <main className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-6 flex-1">
          <CozyGlowCard currentTheme={currentTheme} interactive={false} className="p-5 sm:p-6 rounded-[22px] flex flex-col gap-4">
            {/* Wyszukiwarka */}
            <div className="relative">
              <input
                type="text"
                placeholder="Wyszukaj lekturę, motyw lub epokę..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[var(--surface-2)] border border-[var(--border)]/70 rounded-[14px] py-2.5 pl-10 pr-20 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/75 focus:outline-none focus:border-[var(--accent)] transition-colors duration-200 font-sans"
              />
              <svg
                className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.75}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-2.5 text-[13px] text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                >
                  Wyczyść
                </button>
              )}
            </div>

            {/* Filtry: Status, Typ, Epoka */}
            <div className="flex flex-col gap-3 pt-3 border-t border-[var(--border)]/50">
              <div className="filter-pill-group items-center gap-1.5">
                <span className="text-[13px] text-[var(--text-muted)] mr-1">Status:</span>
                {!hasAccess && (
                  <button
                    onClick={() => {
                      playSound("click");
                      setShowOnlyFree(!showOnlyFree);
                    }}
                    className={pillClass(showOnlyFree)}
                  >
                    Tylko darmowe
                  </button>
                )}
                {[
                  { id: "all" as const, label: "Wszystkie" },
                  { id: "read" as const, label: "Przeczytane" },
                  { id: "unread" as const, label: "Do nauki" },
                ].map((status) => (
                  <button
                    key={status.id}
                    onClick={() => {
                      playSound("click");
                      setReadFilter(status.id);
                    }}
                    className={pillClass(readFilter === status.id)}
                  >
                    {status.label}
                  </button>
                ))}
              </div>

              <div className="filter-pill-group items-center gap-1.5">
                <span className="text-[13px] text-[var(--text-muted)] mr-1">Typ materiału:</span>
                {[
                  { id: "all" as const, label: "Wszystkie typy" },
                  { id: "lektura" as const, label: "Lektury" },
                  { id: "epoka" as const, label: "Epoki" },
                  { id: "pomocnik" as const, label: "Pomocniki" },
                ].map((type) => (
                  <button
                    key={type.id}
                    onClick={() => {
                      playSound("click");
                      setSelectedType(type.id);
                    }}
                    className={pillClass(selectedType === type.id)}
                  >
                    {type.label}
                  </button>
                ))}
              </div>

              <div className="filter-pill-group items-center gap-1.5 pt-2.5 border-t border-[var(--border)]/45">
                <span className="text-[13px] text-[var(--text-muted)] mr-1">Kategoria:</span>
                {eras.map((era) => (
                  <button
                    key={era}
                    onClick={() => {
                      playSound("click");
                      setSelectedEra(era);
                    }}
                    className={pillClass(selectedEra === era, true)}
                  >
                    {era}
                  </button>
                ))}
              </div>
            </div>
          </CozyGlowCard>

          {/* Podsumowanie wyników */}
          <div className="flex items-center justify-between px-1 text-[13px] text-[var(--text-muted)]">
            <span>
              Wyświetlono <strong className="text-[var(--text)] tabular-nums">{sortedNotes.length}</strong> z{" "}
              <span className="tabular-nums">{notes.length}</span> opracowań
            </span>
            <span className="tabular-nums">
              Przeczytane: <strong className="text-[var(--accent-2)]">{readNotes.length}</strong>
            </span>
          </div>

          {/* SIATKA KAFELKÓW */}
          {sortedNotes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {sortedNotes.map((note) => {
                const isLocked = !note.is_free && !hasAccess;
                const isFreeNote = !hasAccess && note.is_free;
                const isRead = readNotes.includes(note.id);
                const typeLabel =
                  note.type === "epoka" ? "Epoka" : note.type === "lektura" ? "Lektura" : "Pomocnik";
                const typeAccentBorder = isRead
                  ? "border-l-[var(--accent-2)]"
                  : note.type === "epoka"
                    ? "border-l-[var(--accent-2)]"
                    : note.type === "lektura"
                      ? "border-l-[var(--warm-2)]/85"
                      : "border-l-[var(--accent)]";

                return (
                  <article
                    key={note.id}
                    className={`cozy-note-card border-l-[3px] ${typeAccentBorder} ${
                      isRead ? "ring-1 ring-[var(--accent-2)]/40" : ""
                    } p-5 sm:p-6 rounded-[20px] flex flex-col justify-between gap-4`}
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span className="text-[var(--accent)] font-medium">{typeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{note.era || "Pomocnik"}</span>
                          {isRead && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--accent-2)] text-[var(--bg)] text-[13px] font-semibold">
                              ✓ Przeczytana
                            </span>
                          )}
                          {isFreeNote && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--accent)] font-medium">Darmowa próbka</span>
                            </>
                          )}
                        </div>
                        <span className="tabular-nums shrink-0">{note.read_time || 15} min</span>
                      </div>

                      <h2 className="text-xl font-serif font-medium text-[var(--text)] leading-snug">
                        {note.title}
                      </h2>

                      <p className="text-[14px] text-[var(--text-muted)] leading-[1.65] line-clamp-3">
                        {getNoteDescription(note)}
                      </p>
                    </div>

                    <div className="flex flex-col gap-3.5 mt-1">
                      {Array.isArray(note.chips) && note.chips.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {note.chips.map((chip: string) => (
                            <span
                              key={chip}
                              className="text-[13px] text-[var(--text-muted)] bg-[var(--surface-2)]/80 px-2.5 py-0.5 rounded-full border border-[var(--border)]/50"
                            >
                              #{chip}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="border-t border-[var(--border)]/50 pt-3 flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
                        <span>{getBottomLeftMetadata(note)}</span>
                        {isFreeNote && <span className="text-[var(--accent)] font-medium">Darmowy dostęp</span>}
                      </div>

                      {/* PRZYCISKI AKCJI */}
                      <div className="flex items-center gap-2.5">
                        <button
                          onClick={(e) => toggleReadNote(note.id, e)}
                          className={`px-3.5 py-2 rounded-full text-[13px] font-semibold transition-all duration-200 cursor-pointer active:scale-[0.98] ${
                            isRead
                              ? "bg-[var(--accent-2)] text-[var(--bg)] shadow-sm"
                              : "bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
                          }`}
                        >
                          {isRead ? "✓ Przeczytane" : "Oznacz"}
                        </button>

                        <a
                          href={`/notes/${note.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`flex-1 py-2 px-4 rounded-full text-[13px] font-semibold transition-all duration-200 text-center cursor-pointer active:scale-[0.98] ${
                            isLocked
                              ? "bg-[var(--surface-2)] border border-[var(--border)] text-[var(--accent)] hover:border-[var(--accent)]/50"
                              : "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] shadow-sm"
                          }`}
                        >
                          {isFreeNote ? "Otwórz za darmo →" : isLocked ? "Zobacz podgląd →" : "Otwórz notatkę →"}
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="cozy-card p-10 text-center">
              <p className="font-hand text-2xl text-[var(--text)]">
                Brak notatek spełniających wybrane kryteria.
              </p>
            </div>
          )}
        </main>
      </div>

      <CozyNotification notification={cozyNotification} onClose={() => setCozyNotification(null)} />
    </div>
  );
}