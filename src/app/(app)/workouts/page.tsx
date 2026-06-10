import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { formatDuration, formatPace } from "@/lib/calc";
import { SWIM_STYLE_LABELS } from "@/lib/labels";
import { deleteRun } from "../runs/actions";
import { deleteSwim } from "../swims/actions";

type FeedItem = {
  key: string;
  performedAt: string;
  kind: "workout" | "run" | "swim";
  title: string;
  stats: string;
  href?: string;
  deleteAction?: () => Promise<void>;
};

const quickActions = [
  {
    href: "/workouts/new",
    label: "Palestra",
    desc: "Pesi e serie",
    icon: "🏋️",
    glow: "bg-volt/15",
  },
  {
    href: "/runs/new",
    label: "Corsa",
    desc: "Km e pace",
    icon: "🏃",
    glow: "bg-ice/15",
  },
  {
    href: "/swims/new",
    label: "Nuoto",
    desc: "Vasche e stile",
    icon: "🏊",
    glow: "bg-ember/12",
  },
];

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Europe/Rome",
  });
}

export default async function WorkoutsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: workouts }, { data: runs }, { data: swims }] =
    await Promise.all([
      supabase
        .from("workouts")
        .select("id, name, performed_at, duration_min, workout_sets(count)")
        .eq("user_id", user!.id)
        .order("performed_at", { ascending: false })
        .limit(8),
      supabase
        .from("runs")
        .select(
          "id, performed_at, distance_km, duration_sec, avg_pace_sec_per_km",
        )
        .eq("user_id", user!.id)
        .order("performed_at", { ascending: false })
        .limit(8),
      supabase
        .from("swims")
        .select("id, performed_at, distance_m, duration_sec, style")
        .eq("user_id", user!.id)
        .order("performed_at", { ascending: false })
        .limit(8),
    ]);

  const feed: FeedItem[] = [
    ...(workouts ?? []).map((w): FeedItem => {
      const setCount =
        (w.workout_sets as unknown as { count: number }[])?.[0]?.count ?? 0;
      return {
        key: `w-${w.id}`,
        performedAt: w.performed_at,
        kind: "workout",
        title: w.name ?? "Allenamento",
        stats: `${setCount} serie${w.duration_min ? ` · ${w.duration_min} min` : ""}`,
        href: `/workouts/${w.id}`,
      };
    }),
    ...(runs ?? []).map(
      (r): FeedItem => ({
        key: `r-${r.id}`,
        performedAt: r.performed_at,
        kind: "run",
        title: `Corsa ${Number(r.distance_km).toLocaleString("it-IT", { maximumFractionDigits: 2 })} km`,
        stats: `${formatDuration(r.duration_sec)} · ${formatPace(Number(r.avg_pace_sec_per_km))}/km`,
        deleteAction: deleteRun.bind(null, r.id),
      }),
    ),
    ...(swims ?? []).map(
      (s): FeedItem => ({
        key: `s-${s.id}`,
        performedAt: s.performed_at,
        kind: "swim",
        title: `Nuoto ${s.distance_m} m`,
        stats: `${formatDuration(s.duration_sec)} · ${formatPace((s.duration_sec / s.distance_m) * 100)}/100m${
          s.style ? ` · ${SWIM_STYLE_LABELS[s.style] ?? s.style}` : ""
        }`,
        deleteAction: deleteSwim.bind(null, s.id),
      }),
    ),
  ]
    .sort(
      (a, b) =>
        new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime(),
    )
    .slice(0, 12);

  const kindIcon: Record<FeedItem["kind"], string> = {
    workout: "🏋️",
    run: "🏃",
    swim: "🏊",
  };

  return (
    <main className="px-4 py-6">
      <header className="animate-rise">
        <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
          Performance sportive
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold">Sport</h1>
      </header>

      {/* Azioni rapide */}
      <section className="mt-5 grid grid-cols-3 gap-3">
        {quickActions.map((a, i) => (
          <Link
            key={a.href}
            href={a.href}
            className="glass animate-rise relative overflow-hidden p-3.5 transition-transform active:scale-95"
            style={{ animationDelay: `${60 + i * 70}ms` }}
          >
            <div
              aria-hidden
              className={`absolute -top-8 -right-8 h-20 w-20 rounded-full ${a.glow} blur-2xl`}
            />
            <span className="text-2xl">{a.icon}</span>
            <p className="mt-2 text-sm font-bold text-snow">{a.label}</p>
            <p className="mt-0.5 text-[0.65rem] text-fog">{a.desc}</p>
          </Link>
        ))}
      </section>

      {/* Progressione */}
      <Link
        href="/workouts/progress"
        className="glass animate-rise mt-3 flex items-center gap-3 p-4 transition-transform active:scale-[0.98] [animation-delay:280ms]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-volt/12 text-volt">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M3 17l5-5 4 4 8-8" />
            <path d="M14 8h6v6" />
          </svg>
        </span>
        <span className="flex-1">
          <span className="block text-sm font-bold text-snow">
            Progressione forza
          </span>
          <span className="mt-0.5 block text-xs text-fog">
            1RM stimato per esercizio nel tempo
          </span>
        </span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-fog">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>

      {/* Feed attività */}
      <section className="animate-rise mt-8 [animation-delay:340ms]">
        <h2 className="text-sm font-semibold text-fog">Attività recenti</h2>
        {feed.length === 0 ? (
          <div className="glass mt-3 px-6 py-10 text-center">
            <span className="animate-pulse-glow text-4xl">🏅</span>
            <p className="mt-4 text-sm text-fog">
              Nessuna attività ancora. Registra la prima sessione: bastano
              due minuti.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0">
            {feed.map((item, i) => {
              const body = (
                <>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-snow/5 text-lg">
                    {kindIcon[item.kind]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-snow">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block font-mono text-xs text-fog">
                      {fmtDate(item.performedAt)} · {item.stats}
                    </span>
                  </span>
                </>
              );
              return (
                <li
                  key={item.key}
                  className="glass animate-rise flex items-center gap-3 px-3 py-2.5"
                  style={{ animationDelay: `${380 + Math.min(i, 6) * 50}ms` }}
                >
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      {body}
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-fog/60">
                        <path d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  ) : (
                    <>
                      <span className="flex min-w-0 flex-1 items-center gap-3">
                        {body}
                      </span>
                      {item.deleteAction && (
                        <ConfirmDeleteButton
                          action={item.deleteAction}
                          ariaLabel={`Elimina ${item.title}`}
                        />
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
