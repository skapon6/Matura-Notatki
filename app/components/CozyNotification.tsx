import React from "react";

interface CozyNotificationProps {
  notification: {
    message: string;
    type: "success" | "error" | "info";
  } | null;
  onClose: () => void;
}

export const CozyNotification: React.FC<CozyNotificationProps> = ({ notification, onClose }) => {
  if (!notification) return null;

  const accentBorder =
    notification.type === "success"
      ? "border-[var(--accent-2)]/60"
      : notification.type === "error"
        ? "border-[var(--danger)]/60"
        : "border-[var(--accent)]/50";

  const dotColor =
    notification.type === "success"
      ? "bg-[var(--accent-2)]"
      : notification.type === "error"
        ? "bg-[var(--danger)]"
        : "bg-[var(--accent)]";

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm cozy-toast-in" role="status" aria-live="polite">
      <div
        className={`cozy-glass flex items-center gap-3 px-4 py-3.5 rounded-[18px] border ${accentBorder} text-[var(--text)]`}
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
        <p className="text-[13px] font-medium leading-relaxed pr-2">
          {notification.message}
        </p>
        <button
          onClick={onClose}
          aria-label="Zamknij powiadomienie"
          className="text-[var(--text-muted)] hover:text-[var(--text)] text-[13px] ml-auto px-1 cursor-pointer transition-colors"
        >
          ✕
        </button>
      </div>
    </div>
  );
};
