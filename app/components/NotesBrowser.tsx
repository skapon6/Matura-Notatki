// components/NotesBrowser.tsx
"use client";

import React, { useState, useEffect } from "react";
import { ThemeClasses } from "../lib/theme";
import Link from "next/link";
import { CozyGlowCard } from "./CozyGlowCard";

export interface NotesBrowserProps {
  notes: any[];
  loading: boolean;
  hasAccess: boolean;
  currentTheme: ThemeClasses;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
  limit?: number;
}

export const NotesBrowser: React.FC<NotesBrowserProps> = ({
  notes,
  loading,
  hasAccess,
  currentTheme,
  limit,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("Wszystkie");
  const [selectedType, setSelectedType] = useState<"all" | "lektura" | "epoka" | "pomocnik">("all");
  const [showOnlyFree, setShowOnlyFree] = useState(false);
  const [readFilter, setReadFilter] = useState<"all" | "read" | "unread">("all");
  const [readNotes, setReadNotes] = useState<number[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem("read_notes");
    if (stored) {
      try {
        setReadNotes(JSON.parse(stored));
      } catch (e) {}
    }
  }, []);

  const toggleReadNote = (noteId: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const isCurrentlyRead = readNotes.includes(noteId);
    const updatedReads = isCurrentlyRead
      ? readNotes.filter((id) => id !== noteId)
      : [...readNotes, noteId];

    setReadNotes(updatedReads);
    localStorage.setItem("read_notes", JSON.stringify(updatedReads));
  };

  const getExcerpt = (note: any) => {
    if (note.excerpt && typeof note.excerpt === "string") return note.excerpt;
    const content = note.content;
    if (typeof content === "string") return content.length > 140 ? content.substring(0, 140) + "..." : content;
    if (Array.isArray(content)) {
      for (const b of content) {
        if (typeof b === "string") return b.length > 140 ? b.substring(0, 140) + "..." : b;
        if (b && (b.content || b.text || b.body)) {
          const t = b.content || b.text || b.body;
          if (typeof t === "string") return t.length > 140 ? t.substring(0, 140) + "..." : t;
        }
      }
    }
    if (content && typeof content === "object") {
      try {
        const s = JSON.stringify(content);
        return s.length > 140 ? s.substring(0, 140) + "..." : s;
      } catch (_) {}
    }
    return note.era ? `Epoka: ${note.era}` : "";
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
      return pewniaki.some((p) => titleLower.includes(p)) ? "Pewniak maturalny" : "Lektura obowiązkowa";
    }
    if (note.type === "epoka") return "Kontekst epoki";
    return "Pomocnik naukowy";
  };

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

    if (selectedSubject === "Inne (Pomocniki)") {
      if (note.type === "epoka" || note.type === "lektura") return false;
    } else if (selectedSubject !== "Wszystkie") {
      const noteEra = (note.era || "").toLowerCase().trim();
      const targetEra = selectedSubject.toLowerCase().trim();

      const eraMatch = noteEra === targetEra;
      const specialMatch =
        (targetEra === "dwudziestolecie" && (noteEra.includes("dwudziestolecie") || noteEra.includes("międzywojenne"))) ||
        (targetEra === "wojna i okupacja" && (noteEra.includes("wojna") || noteEra.includes("okupacj"))) ||
        (targetEra === "współczesność" && noteEra.includes("współczesność")) ||
        noteEra.includes(targetEra);

      if (!eraMatch && !specialMatch) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const titleMatch = (note.title || "").toLowerCase().includes(q);
      const eraMatch = (note.era || "").toLowerCase().includes(q);
      const chipsMatch = Array.isArray(note.chips) && note.chips.some((chip: string) => chip.toLowerCase().includes(q));
      const contentString = typeof note.content === "string" ? note.content : JSON.stringify(note.content || "");
      const contentMatch = contentString.toLowerCase().includes(q);

      if (!titleMatch && !eraMatch && !chipsMatch && !contentMatch) return false;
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

  const displayedNotes = limit ? sortedNotes.slice(0, limit) : sortedNotes;

  const pillClass = (active: boolean, compact = false) =>
    `text-[13px] ${compact ? "px-2.5 py-0.5" : "px-3 py-1"} rounded-full transition-all duration-200 active:scale-[0.98] cursor-pointer ${
      active
        ? "bg-[var(--accent)] text-[var(--bg)] font-semibold shadow-[var(--shadow-pill-active)] translate-y-[0.5px]"
        : "bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
    }`;

  return (
    <>
      <CozyGlowCard currentTheme={currentTheme} interactive={false} className="p-5 rounded-[22px] flex flex-col gap-4">
        {/* Wyszukiwarka */}
        <div className="relative">
          <input
            type="text"
            placeholder="Szukaj lektury, motywu lub epoki..."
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

        {/* Filtry: Status, Typ, Epoka (jeden główny akcent: amber) */}
        <div className="flex flex-col gap-3 pt-3 border-t border-[var(--border)]/50">
          <div className="filter-pill-group items-center gap-1.5">
            <span className="text-[13px] text-[var(--text-muted)] mr-1">Status:</span>
            {!hasAccess && (
              <button
                onClick={() => setShowOnlyFree(!showOnlyFree)}
                className={pillClass(showOnlyFree)}
              >
                Tylko darmowe
              </button>
            )}
            {[
              { id: "all", label: "Wszystkie" },
              { id: "read", label: "Przeczytane" },
              { id: "unread", label: "Do nauki" },
            ].map((status) => (
              <button
                key={status.id}
                onClick={() => setReadFilter(status.id as any)}
                className={pillClass(readFilter === status.id)}
              >
                {status.label}
              </button>
            ))}
          </div>

          <div className="filter-pill-group items-center gap-1.5">
            <span className="text-[13px] text-[var(--text-muted)] mr-1">Typ:</span>
            {[
              { id: "all", label: "Wszystkie" },
              { id: "lektura", label: "Lektury" },
              { id: "epoka", label: "Epoki" },
              { id: "pomocnik", label: "Pomocniki" },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => setSelectedType(type.id as any)}
                className={pillClass(selectedType === type.id)}
              >
                {type.label}
              </button>
            ))}
          </div>

          <div className="filter-pill-group items-center gap-1.5 pt-2.5 border-t border-[var(--border)]/45">
            <span className="text-[13px] text-[var(--text-muted)] mr-1">Epoka:</span>
            {[
              "Wszystkie",
              "Antyk",
              "Średniowiecze",
              "Renesans",
              "Barok",
              "Oświecenie",
              "Romantyzm",
              "Pozytywizm",
              "Młoda Polska",
              "Dwudziestolecie",
              "Wojna i okupacja",
              "Współczesność",
              "Inne (Pomocniki)",
            ].map((subject) => (
              <button
                key={subject}
                onClick={() => setSelectedSubject(subject)}
                className={pillClass(selectedSubject === subject, true)}
              >
                {subject}
              </button>
            ))}
          </div>
        </div>
      </CozyGlowCard>

      {/* Lista notatek */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg font-serif font-medium text-[var(--text)]">
              Baza notatek
            </h2>
            <span className="text-[13px] text-[var(--text-muted)] tabular-nums">
              {displayedNotes.length} / {notes.length}
            </span>
          </div>
          <Link
            href="/notes"
            className="text-[13px] text-[var(--accent)] hover:underline transition-colors"
          >
            Wszystkie →
          </Link>
        </div>

        {loading ? (
          <div className="cozy-card p-8 text-center text-sm text-[var(--text-muted)]">
            Wczytywanie notatek...
          </div>
        ) : filteredNotes.length > 0 ? (
          displayedNotes.map((note) => {
            const isRead = readNotes.includes(note.id);
            const isFreeNote = !hasAccess && note.is_free;
            const typeLabel =
              note.type === "epoka" ? "Epoka" : note.type === "lektura" ? "Lektura" : "Pomocnik";
            const typeAccentBorder =
              note.type === "epoka"
                ? "border-l-[var(--accent-2)]"
                : note.type === "lektura"
                  ? "border-l-[var(--warm-2)]/85"
                  : "border-l-[var(--accent)]";

            return (
              <a
                href={`/notes/${note.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                key={note.id}
                className={`cozy-note-card border-l-[3px] ${isRead ? "border-l-[var(--accent-2)] ring-1 ring-[var(--accent-2)]/40" : typeAccentBorder} p-5 sm:p-6 rounded-[20px] group flex flex-col justify-between cursor-pointer`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[var(--accent)] font-medium">{typeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{note.subject || "Język polski"}</span>
                      {isFreeNote && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--accent)] font-medium">Darmowa próbka</span>
                        </>
                      )}
                    </div>
                    <span className="tabular-nums shrink-0">
                      {note.read_time || note.readTime || 15} min
                    </span>
                  </div>

                  <h3 className="text-xl font-serif font-medium text-[var(--text)] mt-2 leading-snug group-hover:text-[var(--accent)] transition-colors duration-200">
                    {note.title}
                  </h3>

                  <p className="text-[14px] text-[var(--text-muted)] leading-[1.65] mt-2 line-clamp-2">
                    {getExcerpt(note)}
                  </p>
                </div>

                <div className="border-t border-[var(--border)]/50 mt-4 pt-3.5 flex items-center justify-between gap-3">
                  <span className="text-[13px] text-[var(--text-muted)]">
                    {getBottomLeftMetadata(note)}
                  </span>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      onClick={(e) => toggleReadNote(note.id, e)}
                      className={`text-[13px] px-3.5 py-1 rounded-full transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                        isRead
                          ? "bg-[var(--accent-2)] text-[var(--bg)] font-semibold shadow-sm"
                          : "bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      {isRead ? "✓ Przeczytane" : "Oznacz"}
                    </button>

                    <span className="text-[13px] font-medium text-[var(--accent)]">
                      {hasAccess || note.is_free ? "Czytaj →" : "Podgląd →"}
                    </span>
                  </div>
                </div>
              </a>
            );
          })
        ) : (
          <div className="cozy-card p-8 text-center">
            <p className="font-hand text-2xl text-[var(--text)]">
              Brak notatek spełniających wybrane kryteria.
            </p>
          </div>
        )}
      </div>
    </>
  );
};
