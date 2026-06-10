"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "motion/react";

const icons: Record<string, React.ReactNode> = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  ),
  body: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5">
      <circle cx="12" cy="5.5" r="2.5" />
      <path d="M5 10.5c4.5 1.6 9.5 1.6 14 0" />
      <path d="M12 11.5V15m0 0-3 6m3-6 3 6" />
    </svg>
  ),
  sport: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5">
      <path d="M7 8v8M4.5 9.5v5M17 8v8m2.5-6.5v5" />
      <path d="M7 12h10" />
    </svg>
  ),
  food: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5">
      <path d="M12 8c-4 0-6.5 2.7-6.5 6 0 3.5 2.7 6.5 6.5 6.5s6.5-3 6.5-6.5c0-3.3-2.5-6-6.5-6Z" />
      <path d="M12 8c0-2.5 1.5-4 3.5-4.5" />
      <path d="M12 8c0-1.5-.8-2.7-2-3.5" />
    </svg>
  ),
  coach: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5">
      <path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7L12 3Z" />
      <path d="m18.5 14.5.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z" />
    </svg>
  ),
};

const tabs = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/body", label: "Corpo", icon: "body" },
  { href: "/workouts", label: "Sport", icon: "sport" },
  { href: "/nutrition", label: "Cibo", icon: "food" },
  { href: "/coach", label: "Coach", icon: "coach" },
];

/** Navigazione responsive: barra flottante in basso su mobile, sidebar su lg+. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      {/* Mobile: barra flottante */}
      <nav className="fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(env(safe-area-inset-bottom),--spacing(3))] lg:hidden">
        <div className="glass mx-auto flex max-w-lg justify-around rounded-3xl px-1 py-1.5 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.8)]">
          {tabs.map((tab) => {
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`relative flex min-w-15 flex-col items-center gap-0.5 rounded-2xl px-3 py-2 text-[0.65rem] font-semibold transition-colors duration-200 ${
                  active ? "text-volt" : "text-fog active:text-snow"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-2xl bg-volt/12 shadow-[inset_0_0_0_1px_rgb(201_247_58/0.25)]"
                    transition={{ type: "spring", bounce: 0.25, duration: 0.55 }}
                  />
                )}
                <span className="relative">{icons[tab.icon]}</span>
                <span className="relative">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop: sidebar fissa */}
      <nav className="fixed inset-y-0 left-0 z-50 hidden w-60 flex-col border-r border-line bg-carbon-900/60 p-4 backdrop-blur-xl lg:flex">
        <p className="font-display px-2 py-4 text-base font-black tracking-tight whitespace-nowrap">
          TRAINER<span className="text-volt">MASTER</span>
        </p>
        <div className="mt-2 space-y-1">
          {tabs.map((tab) => {
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors duration-200 ${
                  active ? "text-volt" : "text-fog hover:text-snow"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill-side"
                    className="absolute inset-0 rounded-xl bg-volt/12 shadow-[inset_0_0_0_1px_rgb(201_247_58/0.25)]"
                    transition={{ type: "spring", bounce: 0.25, duration: 0.55 }}
                  />
                )}
                <span className="relative">{icons[tab.icon]}</span>
                <span className="relative">{tab.label}</span>
              </Link>
            );
          })}
        </div>
        <p className="mt-auto px-3 text-[0.65rem] leading-relaxed text-fog/70">
          TrainerMaster non fornisce consigli medici.
        </p>
      </nav>
    </MotionConfig>
  );
}
