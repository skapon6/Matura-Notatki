// components/PersonalNotesModal.tsx
"use client";

import React, { useState, useEffect } from "react";
import { ThemeClasses } from "../lib/theme";
import { supabase } from "../lib/supabase";
import { playSound } from "../lib/sounds"; // <-- POPRAWIONY IMPORT (Rozwiązuje błąd!)

interface PersonalNote {
  id: string;
  content: string;
  source?: string;
  created_at: string;
}

interface PersonalNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeClasses;
  personalNotes: PersonalNote[];
  setPersonalNotes: React.Dispatch<React.SetStateAction<PersonalNote[]>>;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
  selectedNote?: PersonalNote | null;
}

export const PersonalNotesModal: React.FC<PersonalNotesModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  personalNotes,
  setPersonalNotes,
  triggerNotification,
  selectedNote,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // Stan przechowujący aktualnie wybrany do podglądu cytat
  const [activePreview, setActivePreview] = useState<PersonalNote | null>(null);

  // Ustawianie domyślnego podglądu (zabezpieczone testem istnienia na zaktualizowanej liście)
  useEffect(() => {
    if (isOpen) {
      // Bezpieczna weryfikacja: sprawdzamy, czy przekazany z góry cytat w ogóle jeszcze istnieje na naszej liście
      const selectedNoteExists = selectedNote && personalNotes.some(
        (n) => String(n.id) === String(selectedNote.id)
      );

      if (selectedNoteExists && selectedNote) {
        setActivePreview(selectedNote);
      } else if (personalNotes.length > 0) {
        // Domyślnie wczytujemy najnowszy (pierwszy na liście) cytat z bazy
        setActivePreview(personalNotes[0]);
      } else {
        setActivePreview(null);
      }
    }
  }, [isOpen, selectedNote, personalNotes]);

  if (!isOpen) return null;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    triggerNotification("Cytat został skopiowany do schowka!", "success");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation(); // Zapobiega otwarciu podglądu usuwanej notatki
    try {
      const { error } = await supabase
        .from("personal_notes")
        .delete()
        .eq("id", id);

      if (error) {
        triggerNotification("Nie udało się usunąć zapisanego cytatu.", "error");
      } else {
        // Bezpieczne filtrowanie listy przy użyciu rzutowania do String (zapobiega błędom typów Supabase)
        const updatedNotes = personalNotes.filter((item) => String(item.id) !== String(id));
        setPersonalNotes(updatedNotes);

        // Rozwiązanie "wiszącego podglądu": jeśli usunięto aktualnie podglądany cytat
        if (activePreview && String(activePreview.id) === String(id)) {
          if (updatedNotes.length > 0) {
            // Automatycznie ładujemy kolejny dostępny cytat do aktywnego widoku
            setActivePreview(updatedNotes[0]);
          } else {
            setActivePreview(null);
          }
        }
        triggerNotification("Cytat został usunięty.", "success");
      }
    } catch (err) {
      console.error(err);
      triggerNotification("Błąd połączenia podczas usuwania.", "error");
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Zapisane cytaty"
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="cozy-card relative w-full max-w-3xl rounded-[24px] flex flex-col max-h-[85vh] overflow-hidden">
        {/* Nagłówek */}
        <div className="p-6 border-b border-[var(--border)]/60 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-serif font-medium text-[var(--text)]">
              Zapisane cytaty
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] mt-0.5 tabular-nums">
              Twój podręczny zeszyt ({personalNotes.length} / 100)
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Zamknij"
            className="p-2 rounded-full hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto scroll-region flex-1 flex flex-col gap-5">
          {/* GŁÓWNA KARTA AKTYWNEGO PODGLĄDU */}
          {activePreview ? (
            <div className="p-6 rounded-[20px] border border-[var(--accent)]/25 bg-[var(--surface-2)] flex flex-col gap-4">
              <div className="flex justify-between items-center gap-3 border-b border-[var(--border)]/50 pb-3">
                <span className="text-[13px] font-medium text-[var(--accent)]">
                  Podgląd cytatu
                </span>
                {activePreview.source && (
                  <span className="text-[13px] text-[var(--text-muted)] bg-[var(--surface)] px-3 py-0.5 rounded-full border border-[var(--border)]/60">
                    {activePreview.source}
                  </span>
                )}
              </div>

              <p className="text-base sm:text-lg text-[var(--text)] italic leading-[1.65] font-serif select-text">
                „{activePreview.content}”
              </p>

              <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-[var(--border)]/50">
                <span className="text-[13px] text-[var(--text-muted)] tabular-nums">
                  Zapisano: {new Date(activePreview.created_at).toLocaleDateString("pl-PL")}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={(e) => handleDelete(e, activePreview.id)}
                    className="px-3.5 py-2 rounded-full border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger-soft)] transition-all duration-200 active:scale-[0.98] text-[13px] font-medium cursor-pointer"
                  >
                    Usuń z zeszytu
                  </button>
                  <button
                    onClick={() => handleCopy(activePreview.content, activePreview.id)}
                    className="px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] font-semibold transition-all duration-200 active:scale-[0.98] text-[13px] cursor-pointer"
                  >
                    {copiedId === activePreview.id ? "✓ Skopiowano" : "Kopiuj cytat"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 px-6 border border-dashed border-[var(--border)] rounded-[20px] bg-[var(--surface-2)]/40">
              <p className="font-hand text-2xl text-[var(--text)]">
                Tu jeszcze pusto. Zapisz coś, co Cię poruszyło.
              </p>
              <p className="text-[13px] text-[var(--text-muted)] mt-2 leading-[1.65]">
                Zaznacz ciekawy fragment w bazie notatek i kliknij ikonę zapisu, aby dodać go do zeszytu.
              </p>
            </div>
          )}

          {/* LISTA WSZYSTKICH ZAPISÓW */}
          {personalNotes.length > 0 && (
            <div>
              <h4 className="text-[13px] font-medium text-[var(--text-muted)] mb-3 px-1">
                Wszystkie zapisane fragmenty
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {personalNotes.map((note) => {
                  const isCurrentActive = activePreview && String(activePreview.id) === String(note.id);
                  return (
                    <div
                      key={note.id}
                      onClick={() => {
                        playSound("click");
                        setActivePreview(note);
                      }}
                      className={`p-4 rounded-[16px] border cursor-pointer transition-all duration-200 flex flex-col gap-2 relative group ${
                        isCurrentActive
                          ? "border-[var(--accent)]/50 bg-[var(--surface-2)]"
                          : "border-[var(--border)]/60 bg-[var(--surface-2)]/50 hover:bg-[var(--surface-2)] hover:border-[var(--border)]"
                      }`}
                    >
                      <button
                        onClick={(e) => handleDelete(e, note.id)}
                        className="absolute top-3 right-3 text-[var(--text-muted)] hover:text-[var(--danger)] p-1 rounded-full transition-opacity opacity-0 group-hover:opacity-100 duration-200 cursor-pointer"
                        title="Usuń cytat"
                        aria-label="Usuń cytat"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>

                      <div className="flex items-center gap-2 pr-6 text-[13px] text-[var(--text-muted)]">
                        {note.source && (
                          <span className="text-[var(--accent)] font-medium truncate">
                            {note.source}
                          </span>
                        )}
                        <span className="tabular-nums shrink-0">
                          {new Date(note.created_at).toLocaleDateString("pl-PL")}
                        </span>
                      </div>
                      <p className="text-[14px] text-[var(--text)] italic leading-[1.6] select-text font-serif line-clamp-3">
                        „{note.content}”
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};