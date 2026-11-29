"use client";

import React, { useRef } from "react";

interface CozyGlowCardProps {
  children: React.ReactNode;
  className?: string;
  currentTheme?: any;
  interactive?: boolean;
}

export const CozyGlowCard: React.FC<CozyGlowCardProps> = ({
  children,
  className = "",
  interactive = true,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    cardRef.current.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={`cozy-card ${interactive ? "cozy-card-interactive cozy-spotlight" : ""} ${className}`}
    >
      {children}
    </div>
  );
};
