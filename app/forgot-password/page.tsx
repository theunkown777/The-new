"use client";

import { useState } from "react";
import Link from "next/link";
import { Erledigtzeile, Fehlerzeile, SchlichteSeite } from "@/components/website/SchlichteSeite";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Anfrage fehlgeschlagen.");
      return;
    }
    setMessage(data.message);
  }

  return (
    <SchlichteSeite>
      <h1 className="d-t1">Passwort vergessen</h1>
      <p className="d-t3 mt-6">Wir schicken Ihnen einen Link zum Zurücksetzen.</p>
      <form onSubmit={handleSubmit} className="mt-12 max-w-[28rem] space-y-6">
        {error && <Fehlerzeile>{error}</Fehlerzeile>}
        {message && <Erledigtzeile>{message}</Erledigtzeile>}
        <div>
          <label className="label" htmlFor="email">E-Mail</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <button type="submit" disabled={loading} className="j-knopf j-knopf-voll w-full disabled:opacity-60 sm:w-auto">
          {loading ? "Wird gesendet…" : "Link anfordern"}
        </button>
      </form>
      <p className="d-k mt-12">
        <Link href="/login" className="j-link inline-flex min-h-[44px] items-center">
          Zurück zur Anmeldung
        </Link>
      </p>
    </SchlichteSeite>
  );
}
