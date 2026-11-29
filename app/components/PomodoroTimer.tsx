// components/PomodoroTimer.tsx
"use client";

import React, { useState, useEffect } from "react";
import { ThemeClasses } from "../lib/theme";
import { playSound } from "../lib/sounds";

interface PomodoroTimerProps {
  currentTheme: ThemeClasses;
  triggerNotification: (message: string, type?: "success" | "error" | "info") => void;
}

function getFocusSubtitle(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Dzień dobry, czas na skupienie";
  if (hour >= 12 && hour < 18) return "Czas na skupienie";
  return "Wieczorna sesja przy lampce";
}

export const PomodoroTimer: React.FC<PomodoroTimerProps> = ({ triggerNotification }) => {
  const [pomodoroMode, setPomodoroMode] = useState<"work" | "break">("work");
  const [workDuration, setWorkDuration] = useState<number>(25);
  const [breakDuration, setBreakDuration] = useState<number>(5);
  const [timeLeft, setTimeLeft] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [focusSubtitle, setFocusSubtitle] = useState<string>("Czas na skupienie");

  const [dailyGoal, setDailyGoal] = useState<number>(25);
  const [minutesStudiedToday, setMinutesStudiedToday] = useState<number>(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setFocusSubtitle(getFocusSubtitle());

    const savedGoal = localStorage.getItem("cozy_study_goal");
    if (savedGoal) setDailyGoal(parseInt(savedGoal, 10));

    const todayStr = new Date().toLocaleDateString("pl-PL");
    const savedDate = localStorage.getItem("cozy_study_date");

    if (savedDate !== todayStr) {
      localStorage.setItem("cozy_study_date", todayStr);
      localStorage.setItem("cozy_study_minutes_today", "0");
      setMinutesStudiedToday(0);
    } else {
      const savedMinutes = localStorage.getItem("cozy_study_minutes_today");
      if (savedMinutes) setMinutesStudiedToday(parseFloat(savedMinutes));
    }

    const savedWorkDur = localStorage.getItem("cozy_pomodoro_work_dur");
    if (savedWorkDur) setWorkDuration(parseInt(savedWorkDur, 10));

    const savedBreakDur = localStorage.getItem("cozy_pomodoro_break_dur");
    if (savedBreakDur) setBreakDuration(parseInt(savedBreakDur, 10));

    const savedMode = (localStorage.getItem("cozy_pomodoro_mode") as "work" | "break") || "work";
    setPomodoroMode(savedMode);

    const savedRunning = localStorage.getItem("cozy_pomodoro_running") === "true";
    const currentDurMin =
      savedMode === "work"
        ? savedWorkDur
          ? parseInt(savedWorkDur, 10)
          : 25
        : savedBreakDur
          ? parseInt(savedBreakDur, 10)
          : 5;

    if (savedRunning) {
      const savedEndTime = localStorage.getItem("cozy_pomodoro_endTime");
      if (savedEndTime) {
        const remaining = Math.round((parseInt(savedEndTime, 10) - Date.now()) / 1000);
        if (remaining > 0) {
          setTimeLeft(remaining);
          setTimerRunning(true);
          setIsFinished(false);
        } else {
          setTimeLeft(0);
          setTimerRunning(false);
          setIsFinished(true);
          localStorage.setItem("cozy_pomodoro_running", "false");
        }
      }
    } else {
      const savedTimeLeft = localStorage.getItem("cozy_pomodoro_timeLeft");
      if (savedTimeLeft) {
        const parsed = parseInt(savedTimeLeft, 10);
        setTimeLeft(parsed);
        setIsFinished(parsed <= 0);
      } else {
        setTimeLeft(currentDurMin * 60);
      }
    }
  }, []);

  useEffect(() => {
    if (!timerRunning) return;

    const tick = () => {
      const savedEndTime = localStorage.getItem("cozy_pomodoro_endTime");
      if (!savedEndTime) {
        setTimerRunning(false);
        return;
      }

      const now = Date.now();
      const endTime = parseInt(savedEndTime, 10);
      const remaining = Math.max(0, Math.round((endTime - now) / 1000));

      setTimeLeft(remaining);

      if (pomodoroMode === "work") {
        const lastTickStr = localStorage.getItem("cozy_pomodoro_last_tick");
        const lastTick = lastTickStr ? parseInt(lastTickStr, 10) : now;
        const deltaSeconds = Math.min(60, Math.max(0, (now - lastTick) / 1000));

        if (deltaSeconds > 0) {
          const currentToday = parseFloat(localStorage.getItem("cozy_study_minutes_today") || "0");
          const updatedToday = currentToday + deltaSeconds / 60;
          localStorage.setItem("cozy_study_minutes_today", updatedToday.toString());
          setMinutesStudiedToday(updatedToday);

          const currentTotalSec = parseInt(localStorage.getItem("cozy_study_time_total") || "0", 10);
          const updatedTotalSec = currentTotalSec + Math.round(deltaSeconds);
          localStorage.setItem("cozy_study_time_total", updatedTotalSec.toString());
        }

        localStorage.setItem("cozy_pomodoro_last_tick", now.toString());
      }

      if (remaining <= 0) {
        setTimerRunning(false);
        setIsFinished(true);
        playSound("success");

        localStorage.setItem("cozy_pomodoro_running", "false");
        localStorage.setItem("cozy_pomodoro_timeLeft", "0");

        if (pomodoroMode === "work") {
          triggerNotification("Dobra robota — czas na herbatę.", "success");
        } else {
          triggerNotification("Przerwa dobiegła końca. Można wracać do nauki.", "info");
        }
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, pomodoroMode, triggerNotification]);

  const toggleTimer = () => {
    playSound("click");
    const nextRunning = !timerRunning;
    setTimerRunning(nextRunning);
    setIsFinished(false);

    if (nextRunning) {
      const currentSeconds =
        timeLeft <= 0 ? (pomodoroMode === "work" ? workDuration * 60 : breakDuration * 60) : timeLeft;
      const now = Date.now();
      const endTime = now + currentSeconds * 1000;

      setTimeLeft(currentSeconds);
      localStorage.setItem("cozy_pomodoro_endTime", endTime.toString());
      localStorage.setItem("cozy_pomodoro_last_tick", now.toString());
      localStorage.setItem("cozy_pomodoro_running", "true");
    } else {
      localStorage.setItem("cozy_pomodoro_running", "false");
      localStorage.setItem("cozy_pomodoro_timeLeft", timeLeft.toString());
    }
  };

  const resetTimer = () => {
    playSound("click");
    setTimerRunning(false);
    setIsFinished(false);
    const defaultTime = pomodoroMode === "work" ? workDuration * 60 : breakDuration * 60;
    setTimeLeft(defaultTime);

    localStorage.setItem("cozy_pomodoro_running", "false");
    localStorage.setItem("cozy_pomodoro_timeLeft", defaultTime.toString());
  };

  const switchPomodoroMode = (newMode: "work" | "break") => {
    playSound("click");
    setTimerRunning(false);
    setIsFinished(false);
    setPomodoroMode(newMode);

    const defaultSeconds = newMode === "work" ? workDuration * 60 : breakDuration * 60;
    setTimeLeft(defaultSeconds);

    localStorage.setItem("cozy_pomodoro_running", "false");
    localStorage.setItem("cozy_pomodoro_mode", newMode);
    localStorage.setItem("cozy_pomodoro_timeLeft", defaultSeconds.toString());
  };

  const setPresetDuration = (minutes: number) => {
    playSound("click");
    setTimerRunning(false);
    setIsFinished(false);

    if (pomodoroMode === "work") {
      setWorkDuration(minutes);
      localStorage.setItem("cozy_pomodoro_work_dur", minutes.toString());
    } else {
      setBreakDuration(minutes);
      localStorage.setItem("cozy_pomodoro_break_dur", minutes.toString());
    }

    const newSeconds = minutes * 60;
    setTimeLeft(newSeconds);
    localStorage.setItem("cozy_pomodoro_running", "false");
    localStorage.setItem("cozy_pomodoro_timeLeft", newSeconds.toString());
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const goalPercentage = Math.min(100, Math.round((minutesStudiedToday / dailyGoal) * 100));

  return (
    <div
      className={`cozy-pomodoro-card p-6 ${timerRunning ? "cozy-pomodoro-running" : ""} ${
        isFinished ? "cozy-pomodoro-finished" : ""
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[13px] font-medium text-[var(--text-muted)]">Pomodoro</h3>
        <div className="flex gap-1 bg-[var(--surface-2)] p-1 rounded-full">
          <button
            onClick={() => switchPomodoroMode("work")}
            className={`text-[13px] px-3 py-1 rounded-full font-medium transition-all duration-200 active:scale-[0.98] cursor-pointer ${
              pomodoroMode === "work"
                ? "bg-[var(--accent)] text-[var(--bg)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            Nauka
          </button>
          <button
            onClick={() => switchPomodoroMode("break")}
            className={`text-[13px] px-3 py-1 rounded-full font-medium transition-all duration-200 active:scale-[0.98] cursor-pointer ${
              pomodoroMode === "break"
                ? "bg-[var(--accent)] text-[var(--bg)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            Przerwa
          </button>
        </div>
      </div>

      {/* Czas w Fraunces z tabular-nums */}
      <div className="rounded-[18px] py-6 px-4 text-center bg-[var(--surface-2)] transition-colors duration-300">
        <span
          className={`text-5xl font-serif font-medium tracking-tight tabular-nums select-none leading-none ${
            isFinished ? "text-[var(--accent)]" : "text-[var(--text)]"
          }`}
        >
          {formatTime(timeLeft)}
        </span>
        <p className="text-[13px] text-[var(--text-muted)] mt-2.5 leading-relaxed">
          {isFinished
            ? pomodoroMode === "work"
              ? "Dobra robota — czas na herbatę."
              : "Przerwa dobiegła końca."
            : pomodoroMode === "work"
              ? focusSubtitle
              : "Chwila odpoczynku"}
        </p>
      </div>

      {/* Presety */}
      <div className="flex items-center justify-center gap-2 mt-3.5">
        {(pomodoroMode === "work" ? [15, 20, 25] : [5, 10, 15]).map((mins) => {
          const isSelected = (pomodoroMode === "work" ? workDuration : breakDuration) === mins;
          return (
            <button
              key={mins}
              onClick={() => setPresetDuration(mins)}
              disabled={timerRunning}
              className={`text-[13px] px-3 py-1 rounded-full transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                isSelected
                  ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                  : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]"
              } disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {mins}m
            </button>
          );
        })}
      </div>

      {/* Sterowanie */}
      <div className="grid grid-cols-2 gap-2.5 mt-4">
        {isFinished ? (
          <button
            onClick={() => switchPomodoroMode(pomodoroMode === "work" ? "break" : "work")}
            className="col-span-2 py-2.5 rounded-[14px] text-sm font-semibold transition-all duration-200 active:scale-[0.98] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)] cursor-pointer"
          >
            {pomodoroMode === "work" ? "Rozpocznij przerwę" : "Rozpocznij naukę"}
          </button>
        ) : (
          <>
            <button
              onClick={toggleTimer}
              className={`py-2.5 rounded-[14px] text-sm font-semibold transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                timerRunning
                  ? "bg-[var(--surface-2)] text-[var(--text)] hover:bg-[var(--border)]/60"
                  : "bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--bg)]"
              }`}
            >
              {timerRunning ? "Pauza" : "Start"}
            </button>

            <button
              onClick={resetTimer}
              className="py-2.5 rounded-[14px] text-sm font-medium bg-[var(--surface-2)]/70 hover:bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] active:scale-[0.98] transition-all duration-200 cursor-pointer"
            >
              Reset
            </button>
          </>
        )}
      </div>

      {/* Cel dzienny — napełniający się pasek z ramką "pustej filiżanki" */}
      <div className="mt-5 pt-4 border-t border-[var(--border)]/50 flex flex-col gap-2.5">
        <div className="flex justify-between items-center text-[13px] text-[var(--text-muted)]">
          <span>Cel dzienny</span>
          <span className="tabular-nums text-[var(--text)]">
            {Math.floor(minutesStudiedToday)} / {dailyGoal} min
          </span>
        </div>

        <div
          className="relative w-full h-3.5 rounded-full overflow-hidden bg-[var(--bg)]/75 border border-[var(--border)] shadow-[inset_0_1px_3px_rgba(8,6,4,0.55)]"
          role="progressbar"
          aria-valuenow={goalPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Postęp dziennego celu nauki"
        >
          {/* Subtelna podziałka pustej filiżanki (25%, 50%, 75%) */}
          <div className="pointer-events-none absolute inset-0 flex justify-evenly" aria-hidden="true">
            <span className="w-px h-full bg-[var(--border)]/55" />
            <span className="w-px h-full bg-[var(--border)]/55" />
            <span className="w-px h-full bg-[var(--border)]/55" />
          </div>
          <div
            className="relative h-full rounded-full transition-all duration-400 ease-out"
            style={{
              width: `${goalPercentage}%`,
              minWidth: goalPercentage > 0 ? "8px" : "0px",
              background:
                goalPercentage >= 100
                  ? "linear-gradient(90deg, #8a9a7b 0%, #a4b594 100%)"
                  : "linear-gradient(90deg, #b87a35 0%, #e0a458 70%, #f0be7a 100%)",
            }}
          />
        </div>

        {goalPercentage >= 100 && (
          <span className="text-[13px] text-[var(--accent-2)]">
            Dzisiejszy cel osiągnięty.
          </span>
        )}
      </div>
    </div>
  );
};
