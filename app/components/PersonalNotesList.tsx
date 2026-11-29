"use client";

import React from "react";
import { ThemeClasses } from "../lib/theme";
import { supabase } from "../lib/supabase";

interface PersonalNote {
  id: string;
  content: string;
  source?: string;
  created_at: string;
}

interface PersonalNotesListProps {
  currentTheme: ThemeClasses;
  personalNotes: PersonalNote[];
  setPersonalNotes: React.Dispatch<React.SetStateAction<PersonalNote[]>>;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
  loading: boolean;
  onOpenModal: (note?: PersonalNote) => void;
}

export const PersonalNotesList: React.FC<PersonalNotesListProps> = ({
  personalNotes,
  setPersonalNotes,
  triggerNotification,
  loading,
  onOpenModal,
}) => {
  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      const { error } = await supabase
        .from("personal_notes")
        .delete()
        .eq("id", id);

      if (error) {
        triggerNotification("Nie udało się usunąć zapisanego cytatu.", "error");
      } else {
        setPersonalNotes((prev) => prev.filter((item) => item.id !== id));
        triggerNotification("Cytat został usunięty.", "success");
      }
    } catch (err) {
      console.error(err);
      triggerNotification("Błąd połączenia podczas usuwania.", "error");
    }
  };

  if (loading) {
    return (
      <div className="py-4 text-[13px] text-[var(--text-muted)]">
        Wczytywanie cytatów...
      </div>
    );
  }

  if (personalNotes.length === 0) {
    return (
      <div className="py-5 px-4 bg-[var(--surface-2)]/65 rounded-[16px] text-[var(--text-muted)] select-none">
        <p className="font-hand text-xl text-[var(--text)] leading-snug">
          Tu jeszcze pusto. Zapisz coś, co Cię poruszyło.
        </p>
        <p className="text-[13px] mt-2 leading-relaxed">
          Zaznacz fragment podczas czytania notatki, aby zachować go tutaj.
        </p>
      </div>
    );
  }

  const latestNotes = personalNotes.slice(0, 3);

  return (
    <div className="flex flex-col gap-3">
      {latestNotes.map((note) => (
        <div
          key={note.id}
          onClick={() => onOpenModal(note)}
          className="group relative pl-3.5 pr-8 py-2.5 rounded-r-xl border-l-2 border-[var(--accent)]/45 hover:border-[var(--accent)] hover:bg-[var(--surface-2)]/70 cursor-pointer transition-all duration-200 flex flex-col gap-1 select-none"
        >
          <button
            onClick={(e) => handleDelete(e, note.id)}
            className="absolute top-2 right-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] p-1 rounded-lg transition-opacity opacity-0 group-hover:opacity-100 cursor-pointer"
            title="Usuń cytat"
            aria-label="Usuń cytat"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {note.source && (
            <span className="text-[13px] font-medium text-[var(--text-muted)]">
              {note.source}
            </span>
          )}

          <p className="text-[13px] text-[var(--text)] font-serif italic leading-[1.65] line-clamp-3">
            „{note.content}”
          </p>

          <span className="text-[13px] text-[var(--text-muted)] opacity-80">
            {new Date(note.created_at).toLocaleDateString("pl-PL")}
          </span>
        </div>
      ))}

      {personalNotes.length > 3 && (
        <button
          onClick={() => onOpenModal()}
          className="text-[13px] text-[var(--accent)] hover:underline font-medium text-left mt-1 cursor-pointer transition-colors"
        >
          Zobacz wszystkie ({personalNotes.length})
        </button>
      )}
    </div>
  );
};
