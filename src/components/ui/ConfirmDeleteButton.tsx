"use client";

import { useEffect, useState, useTransition } from "react";

/**
 * Eliminazione a doppio tap: il primo arma ("Sicuro?"), il secondo esegue
 * la server action passata via prop (già bindata all'id).
 */
export function ConfirmDeleteButton({
  action,
  ariaLabel = "Elimina",
}: {
  action: () => Promise<void>;
  ariaLabel?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  // Larghezza fissa per i due stati: niente layout shift sotto il dito
  // tra il primo e il secondo tap.
  return (
    <span className="flex w-18 shrink-0 justify-end">
      {armed ? (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await action();
            })
          }
          className="animate-pop flex h-11 w-full items-center justify-center rounded-xl bg-ember/15 text-xs font-bold text-ember disabled:opacity-50"
        >
          {pending ? "…" : "Sicuro?"}
        </button>
      ) : (
        <button
          type="button"
          aria-label={ariaLabel}
          onClick={() => setArmed(true)}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-fog transition-colors active:bg-ember/15 active:text-ember"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="h-4.5 w-4.5"
          >
            <path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </svg>
        </button>
      )}
    </span>
  );
}
