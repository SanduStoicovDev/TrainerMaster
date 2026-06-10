"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
        emailRedirectTo: `${location.origin}/auth/callback`,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      setError(
        msg.includes("already registered") || error.code === "user_already_exists"
          ? "Questa email è già registrata. Prova ad accedere."
          : msg.includes("password")
            ? "Password troppo debole: usa almeno 8 caratteri."
            : "Registrazione non riuscita. Riprova tra qualche istante.",
      );
      setLoading(false);
      return;
    }

    setDone(true);
  }

  if (done) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="glass animate-pop w-full max-w-sm px-6 py-12">
          <span className="animate-pulse-glow text-5xl">📬</span>
          <h1 className="font-display mt-5 text-xl font-bold">
            Controlla la tua email
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-fog">
            Ti abbiamo inviato un link di conferma a{" "}
            <span className="font-semibold text-snow">{email}</span>. Aprilo
            per attivare l&apos;account.
          </p>
          <Link
            href="/login"
            className="btn-ghost mt-8 w-full font-bold text-volt"
          >
            Torna al login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center px-6 py-12">
      <div className="mx-auto w-full max-w-sm">
        <header className="animate-rise text-center">
          <p className="font-mono text-[0.65rem] tracking-[0.3em] text-volt uppercase">
            Train · Eat · Improve
          </p>
          <h1 className="font-display mt-3 text-2xl font-black tracking-tight">
            Crea il tuo account
          </h1>
        </header>

        <form
          onSubmit={handleSubmit}
          className="glass animate-rise mt-10 space-y-4 p-6 [animation-delay:120ms]"
        >
          <div>
            <label
              htmlFor="displayName"
              className="block text-sm font-semibold text-fog"
            >
              Nome
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              autoComplete="name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="field mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-fog"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-fog"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field mt-1.5"
            />
            <p className="mt-1.5 text-xs text-fog/70">Minimo 8 caratteri</p>
          </div>

          {error && (
            <p className="animate-pop rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-volt w-full">
            {loading ? "Registrazione…" : "Registrati"}
          </button>
        </form>

        <p className="animate-rise mt-6 text-center text-sm text-fog [animation-delay:220ms]">
          Hai già un account?{" "}
          <Link
            href="/login"
            className="inline-block px-2 py-3 -my-3 font-bold text-volt active:text-volt-soft"
          >
            Accedi
          </Link>
        </p>
      </div>
    </main>
  );
}
