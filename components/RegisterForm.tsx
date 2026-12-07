"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { FACH_GRUPPEN, SPECIALTY_AUSWAHL } from "@/lib/specialties";
import Link from "next/link";
import { BESTAETIGUNG_UNTERNEHMER, BESTAETIGUNG_VERTRAGSTEXTE } from "@/lib/registrierung";
import { Begriffnotiz, Rand } from "@/components/website/Randnotiz";

// Formular der Registrierung. Nur zu sehen, wenn die Registrierung geöffnet ist (lib/registrierung.ts);
// die beiden Bestätigungen prüft der Server noch einmal (app/api/register/route.ts).
export function RegisterForm() {
  const router = useRouter();
  const [practiceName, setPracticeName] = useState("");
  const [specialty, setSpecialty] = useState("");
  // Vorauswahl über /register?fach=haut (z. B. von den Fachseiten).
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("fach");
    if (f && f in SPECIALTY_AUSWAHL) setSpecialty(f);
  }, []);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [unternehmer, setUnternehmer] = useState(false);
  const [vertragstexte, setVertragstexte] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unternehmer || !vertragstexte) return setError("Bitte bestätigen Sie beide Hinweise unter dem Formular.");
    setLoading(true);
    setError(null);

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ practiceName, name, email, password, specialty, unternehmer, vertragstexte }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Registrierung fehlgeschlagen.");
      setLoading(false);
      return;
    }

    const result = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);

    if (result?.error) {
      router.push("/login");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  // Satz „Das Blatt“ (Spezifikation 8.5): Titel, Formular in der Textspalte (Felder .input), Begriffe in der Randspalte.
  // Die Seite (app/register/page.tsx) setzt den Rahmen mit Kopf und Fuß.
  return (
    <>
      <div className="d-satz pb-16 pt-12 lg:pt-16">
        <div className="d-text">
          <h1 className="d-t1">Praxis registrieren</h1>
          <p className="d-t3 mt-6">Nur für Praxen und andere Unternehmer. Nicht für Verbraucher.</p>
        </div>
      </div>
      <section className="d-teil" aria-label="Konto anlegen">
        <div className="d-satz">
          <div className="d-text">
            <form onSubmit={handleSubmit} className="max-w-[28rem] space-y-6" data-testid="register-form">
              {error && (
                <p role="alert" className="d-k border-l-2 border-red-700 pl-4 text-red-700">
                  {error}
                </p>
              )}
              <div>
                <label className="label" htmlFor="practiceName">Praxisname</label>
                <input
                  id="practiceName"
                  required
                  className="input"
                  value={practiceName}
                  onChange={(e) => setPracticeName(e.target.value)}
                  placeholder="Praxis Mustermann"
                />
              </div>
              <div>
                <label className="label" htmlFor="specialty">Fachgebiet</label>
                <select id="specialty" required className="input" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
                  <option value="" disabled>Bitte wählen …</option>
                  {FACH_GRUPPEN.map((g) => (
                    <optgroup key={g.titel} label={g.titel}>
                      {g.faecher.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </optgroup>
                  ))}
                  <option value="andere">{SPECIALTY_AUSWAHL.andere}</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="name">Ihr Name</label>
                <input
                  id="name"
                  required
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="email">E-Mail</label>
                <input
                  id="email"
                  type="email"
                  required
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="password">Passwort</label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="d-f mt-1">Mindestens 8 Zeichen</p>
              </div>
              <div className="space-y-4 border-t border-linie pt-6">
                <label className="d-k flex items-start gap-3 text-tinte">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700" checked={unternehmer} onChange={(e) => setUnternehmer(e.target.checked)} data-testid="register-unternehmer" />
                  <span>{BESTAETIGUNG_UNTERNEHMER}</span>
                </label>
                <label className="d-k flex items-start gap-3 text-tinte">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700" checked={vertragstexte} onChange={(e) => setVertragstexte(e.target.checked)} data-testid="register-vertragstexte" />
                  <span>
                    {BESTAETIGUNG_VERTRAGSTEXTE}{" "}
                    <Link href="/avv" target="_blank" className="j-link text-brand-700">AVV-Muster</Link>
                    {" · "}
                    <Link href="/impressum#zweck" target="_blank" className="j-link text-brand-700">Wofür Sorrida bestimmt ist</Link>
                  </span>
                </label>
              </div>
              <p className="d-f">
                Das Konto kostet nichts. Kostenpflichtig wird Sorrida erst, wenn Sie später ausdrücklich ein Paket bestellen. Informationen zum
                Datenschutz: <Link href="/datenschutz" target="_blank" className="j-link">Datenschutzerklärung</Link>.
              </p>
              <p className="d-k">Danach bestätigen Sie Ihre E-Mail-Adresse und richten die Anmeldung mit Code vom Handy ein. Dann sehen Sie Ihre ersten Schritte.</p>
              <button type="submit" disabled={loading} className="j-knopf j-knopf-voll w-full disabled:opacity-60 sm:w-auto" data-testid="register-absenden">
                {loading ? "Wird erstellt…" : "Konto für die Praxis anlegen"}
              </button>
            </form>
            <p className="d-k mt-12">
              Bereits registriert?{" "}
              <Link href="/login" className="j-link">
                Anmelden
              </Link>
            </p>
            <p className="d-f mt-4" data-testid="register-rechtliches">
              <Link href="/impressum" className="j-link">Impressum</Link> ·{" "}
              <Link href="/datenschutz" className="j-link">Datenschutz</Link> ·{" "}
              <Link href="/avv" className="j-link">AVV-Muster</Link>
            </p>
          </div>
          <Rand>
            <Begriffnotiz wort="zwei-faktor" />
            <Begriffnotiz wort="avv" />
          </Rand>
        </div>
      </section>
    </>
  );
}
