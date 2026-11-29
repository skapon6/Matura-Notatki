// app/components/QuoteCard.tsx
"use client";

import React, { useState, useEffect } from "react";
import { playSound } from "../lib/sounds";

interface QuoteCardProps {
  currentTheme: any;
}

interface Quote {
  text: string;
  author: string;
}

const MATURA_QUOTES: Quote[] = [
  { text: "Nie ma skrótów do miejsc, do których dojść warto.", author: "Beverly Sills" },
  { text: "Granice mojego języka są granicami mojego świata.", author: "Ludwig Wittgenstein" },
  { text: "Kto czyta książki, żyje podwójnie.", author: "Umberto Eco" },
  { text: "Człowiek nie jest stworzony do klęski. Człowieka można zniszczyć, ale nie pokonać.", author: "Ernest Hemingway" },
  { text: "Wiem, że nic nie wiem.", author: "Sokrates" },
  { text: "Non omnis moriar.", author: "Horacy" },
  { text: "Żaden wiatr nie jest pomyślny temu, kto nie wie, do którego portu płynie.", author: "Seneka Młodszy" },
  { text: "Być albo nie być – oto jest pytanie.", author: "William Szekspir" },
  { text: "Miej serce i patrzaj w serce!", author: "Adam Mickiewicz" },
  { text: "Nie bój się iść powoli, obawiaj się jedynie stania w miejscu.", author: "Przysłowie chińskie" },
  { text: "Zacznij tam, gdzie jesteś. Użyj tego, co masz. Rób to, co możesz.", author: "Arthur Ashe" },
  { text: "Jedynym człowiekiem, który nigdy nie popełnia błędów, jest ten, który nigdy nic nie robi.", author: "Theodore Roosevelt" },
  { text: "Nie wiedzieć – to błąd, nie chcieć wiedzieć – to grzech.", author: "Przysłowie polskie" },
  { text: "A to miej na pilnej pieczy, abyś czytał, kiedy tylko masz wolny czas.", author: "Mikołaj Rej" },
  { text: "Nic dwa razy się nie zdarza i nie zdarzy.", author: "Wisława Szymborska" },
  { text: "A niechaj narodowie wżdy postronni znają, iż Polacy nie gęsi, iż swój język mają.", author: "Mikołaj Rej" },
  { text: "Cudze chwalicie, swego nie znacie, sami nie wiecie, co posiadacie.", author: "Stanisław Jachowicz" },
  { text: "Człowiekiem jestem; nic, co ludzkie, nie jest mi obce.", author: "Terencjusz" },
  { text: "Sapere aude – odważ się być mądrym.", author: "Horacy" },
  { text: "Lepiej zaliczać się do niektórych, niż do wszystkich.", author: "Andrzej Sapkowski" },
  { text: "Poezja to wielka pani, której ani schlebiać, ani kłamać nie wolno.", author: "Zbigniew Herbert" },
  { text: "Wszystko wypływa z tej samej tęsknoty za sensem.", author: "Czesław Miłosz" },
  { text: "Los sprzyja umysłom przygotowanym.", author: "Ludwik Pasteur" },
  { text: "Wiedza to potęga.", author: "Francis Bacon" },
  { text: "Wyobraźnia bez wiedzy może stworzyć rzeczy piękne; wiedza bez wyobraźni najwyżej pożyteczne.", author: "Stanisław Lem" },
  { text: "Bądź wierny. Idź.", author: "Zbigniew Herbert" },
  { text: "Książki to są najlepsi twoi przyjaciele, nie wyśmieją, nie zdradzą, a nauczą wiele.", author: "Jan Rak" },
  { text: "Koniec i bomba, a kto czytał, ten trąba!", author: "Witold Gombrowicz" },
];

const getDailyQuoteIndex = (quotesCount: number): number => {
  if (quotesCount === 0) return 0;
  const daysSinceEpoch = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  return daysSinceEpoch % quotesCount;
};

export function QuoteCard({}: QuoteCardProps) {
  const [index, setIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const dailyIdx = getDailyQuoteIndex(MATURA_QUOTES.length);
    setIndex(dailyIdx);
  }, []);

  const handleNextQuote = () => {
    try {
      playSound("click");
    } catch (e) {}

    setFade(false);
    setTimeout(() => {
      setIndex((prev) => (prev + 1) % MATURA_QUOTES.length);
      setFade(true);
    }, 180);
  };

  const currentQuote = MATURA_QUOTES[index];

  return (
    <button
      type="button"
      onClick={handleNextQuote}
      title="Kliknij, aby zobaczyć kolejny cytat"
      className="sticky-note w-full p-6 pt-7 text-left flex flex-col justify-between min-h-[175px] cursor-pointer group select-none"
    >
      <div className="flex items-center justify-between mb-3 w-full">
        <span className="text-[13px] font-medium text-[var(--paper-muted)]">Cytat dnia</span>
        <span className="text-[13px] text-[var(--paper-muted)] opacity-75 group-hover:opacity-100 transition-opacity duration-200">
          Następny
        </span>
      </div>

      <div className={`flex flex-col justify-center flex-1 transition-opacity duration-200 ${fade ? "opacity-100" : "opacity-0"}`}>
        <p className="font-hand font-semibold text-[21px] text-[var(--paper-text)] leading-[1.45]">
          „{currentQuote?.text}”
        </p>
        <p className="text-[13px] text-[var(--paper-muted)] mt-3 font-medium">
          — {currentQuote?.author}
        </p>
      </div>
    </button>
  );
}
