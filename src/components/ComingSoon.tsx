type Props = {
  icon: string;
  title: string;
  phase: string;
  description: string;
};

export function ComingSoon({ icon, title, phase, description }: Props) {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <div className="glass animate-rise relative w-full max-w-sm overflow-hidden px-6 py-12">
        <div
          aria-hidden
          className="absolute -top-20 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-volt/12 blur-3xl"
        />
        <span className="animate-pulse-glow inline-block text-5xl">
          {icon}
        </span>
        <p className="mt-5 inline-block rounded-full border border-volt/30 bg-volt/10 px-3 py-1 font-mono text-[0.65rem] font-bold tracking-[0.15em] text-volt uppercase">
          {phase}
        </p>
        <h1 className="font-display mt-3 text-xl font-bold">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-fog">{description}</p>
      </div>
    </main>
  );
}
