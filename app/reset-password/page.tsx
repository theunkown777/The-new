"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Erledigtzeile, Fehlerzeile, SchlichteSeite } from "@/components/website/SchlichteSeite";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Zurücksetzen fehlgeschlagen.");
      return;
    }
    setDone(true);
    setTimeout(() => router.push("/login"), 2000);
  }

  if (!token) {
    return (
      <Fehlerzeile>
        Kein gültiger Link. Bitte fordern Sie unter{" "}
        <Link href="/forgot-password" className="j-link">
          Passwort vergessen
        </Link>{" "}
        einen neuen an.
      </Fehlerzeile>
    );
  }

  if (done) {
    return (
      <Erledigtzeile>Passwort geändert. Sie werden zur Anmeldung weitergeleitet…</Erledigtzeile>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-[28rem] space-y-6">
      {error && <Fehlerzeile>{error}</Fehlerzeile>}
      <div>
        <label className="label" htmlFor="password">Neues Passwort</label>
        <input
          id="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          aria-describedby="passwort-regel"
          className="input"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p id="passwort-regel" className="d-f mt-2">Mindestens 8 Zeichen</p>
      </div>
      <button type="submit" disabled={loading} className="j-knopf j-knopf-voll w-full disabled:opacity-60 sm:w-auto">
        {loading ? "Speichert…" : "Passwort setzen"}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <SchlichteSeite>
      <h1 className="d-t1">Neues Passwort setzen</h1>
      <div className="mt-12">
        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </div>
      <p className="d-k mt-12">
        <Link href="/login" className="j-link inline-flex min-h-[44px] items-center">
          Zurück zur Anmeldung
        </Link>
      </p>
    </SchlichteSeite>
  );
}
