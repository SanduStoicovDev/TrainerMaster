"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError("Credenziali non valide. Riprova.");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center px-6 py-12">
      <div className="mx-auto w-full max-w-sm">
        <header className="animate-rise text-center">
          <p className="font-mono text-[0.65rem] tracking-[0.3em] text-volt uppercase">
            Train · Eat · Improve
          </p>
          <h1 className="font-display mt-3 text-3xl font-black tracking-tight">
            TRAINER
            <span className="text-volt">MASTER</span>
          </h1>
          <p className="mt-2 text-sm text-fog">Il tuo coach personale</p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="glass animate-rise mt-10 space-y-4 p-6 [animation-delay:120ms]"
        >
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
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field mt-1.5"
            />
          </div>

          {error && (
            <p className="animate-pop rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-volt w-full">
            {loading ? "Accesso in corso…" : "Accedi"}
          </button>
        </form>

        <p className="animate-rise mt-6 text-center text-sm text-fog [animation-delay:220ms]">
          Non hai un account?{" "}
          <Link
            href="/signup"
            className="inline-block px-2 py-3 -my-3 font-bold text-volt active:text-volt-soft"
          >
            Registrati
          </Link>
        </p>
      </div>
    </main>
  );
}
