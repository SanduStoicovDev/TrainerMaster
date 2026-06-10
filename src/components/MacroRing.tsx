"use client";

import { CountUp } from "@/components/ui/CountUp";

/**
 * Anello kcal consumate vs target. Si riempie al mount con un keyframe CSS
 * (ring-fill in globals.css, disattivato da prefers-reduced-motion);
 * oltre il target vira su ember.
 */
export function MacroRing({
  value,
  target,
  size = 150,
}: {
  value: number;
  target: number | null;
  size?: number;
}) {
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = target && target > 0 ? Math.min(value / target, 1) : 0;
  const over = target != null && target > 0 && value > target;
  const color = over ? "#fb7185" : "#c9f73a";

  return (
    <div
      className="relative"
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        target
          ? `${Math.round(value)} kcal su ${target} kcal`
          : `${Math.round(value)} kcal`
      }
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(238 241 246 / 0.08)"
          strokeWidth={stroke}
        />
        {target != null && target > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            style={{
              ["--fill-from" as string]: `${c}`,
              animation: "ring-fill 1.1s cubic-bezier(0.22, 1, 0.36, 1) both",
              filter: `drop-shadow(0 0 8px ${color}55)`,
            }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="font-display text-3xl font-bold text-snow">
          <CountUp value={value} decimals={0} />
        </p>
        <p className="font-mono text-[0.65rem] text-fog">
          {target ? `/ ${target.toLocaleString("it-IT")} kcal` : "kcal"}
        </p>
      </div>
    </div>
  );
}

/** Barra orizzontale per un macro (g consumati vs target). */
export function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number | null;
  color: string;
}) {
  const pct =
    target && target > 0 ? Math.min((value / target) * 100, 100) : 0;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
          {label}
        </p>
        <p className="font-mono text-xs text-snow">
          <span className="font-bold">{Math.round(value)}</span>
          <span className="text-fog">
            {target ? ` / ${target} g` : " g"}
          </span>
        </p>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-snow/8">
        {target != null && target > 0 && (
          <div
            className="h-full rounded-full"
            style={{
              width: `${pct}%`,
              background: color,
              animation: "bar-fill 1s cubic-bezier(0.22, 1, 0.36, 1) both",
            }}
          />
        )}
      </div>
    </div>
  );
}
