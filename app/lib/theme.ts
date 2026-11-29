// lib/theme.ts

export type CozyTheme = "library" | "rainy" | "fireplace" | "minimal";

export interface ThemeClasses {
  bg: string;
  cardBg: string;
  cardBorder: string;
  accentText: string;
  accentBg: string;
  accentHover: string;
  glow: string;
  btnBorder: string;
  textColor: string;
  subText: string;
}

export const getThemeClasses = (_theme: CozyTheme): ThemeClasses => {
  return {
    bg: "bg-[var(--bg)]",
    cardBg: "bg-[var(--surface)]",
    cardBorder: "border-[var(--border)]",
    accentText: "text-[var(--accent)]",
    accentBg: "bg-[var(--accent)]",
    accentHover: "hover:bg-[var(--accent-hover)]",
    glow: "",
    btnBorder: "border-[var(--border)]",
    textColor: "text-[var(--text)]",
    subText: "text-[var(--text-muted)]",
  };
};
