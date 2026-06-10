"use client";

import { useEffect, useState } from "react";
import { animate, useReducedMotion } from "motion/react";

type Props = {
  value: number;
  decimals?: number;
  duration?: number;
  className?: string;
};

/** Numero che "conta" fino al valore finale al mount (formato it-IT). */
export function CountUp({ value, decimals = 1, duration = 1.1, className }: Props) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const controls = animate(0, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: setDisplay,
    });
    return () => controls.stop();
  }, [value, duration, reduced]);

  const shown = reduced ? value : display;

  return (
    <span className={className}>
      {shown.toLocaleString("it-IT", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  );
}
