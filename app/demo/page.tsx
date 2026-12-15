"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { authServiceAvailable } from "@/lib/authAvailable";
import { FACH_GRUPPEN } from "@/lib/specialties";
import { BETREIBER } from "@/lib/betreiber";
import { PILOT_ZIEL } from "@/lib/pricing";
import { DEMO_FEHLER, DEMO_PROTOKOLL } from "@/lib/demoFehler";
import { fehlerMelden } from "@/components/fehlerMelden";
import { demoWeiter } from "@/lib/demoWeiter";

/**
 * Was der Besucher sieht: „fach“ (Fach fehlt), „zuViele“ (Grenze je Anschluss) oder „allgemein“ (alles andere).
 * Bei „allgemein“ steht nur DEMO_FEHLER da; die Technik geht ins Fehlerprotokoll (lib/demoFehler.ts).
 */
type DemoFehlerZustand = { art: "fach" | "zuViele"; text: string } | { art: "allgemein" };

// Einstieg "Als Gast ansehen": legt per Klick eine eigene Demo-Praxis an und
// meldet direkt an. Bewusst per Knopf statt automatisch, damit Suchmaschinen
// und Link-Vorschauen keine Gastzugänge erzeugen.
export default function DemoPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DemoFehlerZustand | null>(null);
  const [fach, setFach] = useState<string>("");
  // Ziel nach dem Start (/demo?weiter=/empfang); nur Pfade aus lib/demoWeiter.ts, sonst die Übersicht.
  const [ziel, setZiel] = useState<string>(demoWeiter(null));
  const authPruefung = useRef<Promise<boolean> | null>(null);

  // Vorauswahl über /demo?fach=haut (z. B. von den Fachgebietsseiten).
  // Dazu den Gastzugang-Dienst schon beim Öffnen der Seite wecken, damit der Klick nicht auf
  // einen kalten Server und den Aufbau der Datenbankverbindung warten muss. Legt nichts an.
  useEffect(() => {
    fetch("/api/demo", { method: "GET", cache: "no-store" }).catch(() => {});
    // Den Anmeldedienst ebenfalls schon jetzt prüfen; der Klick wartet dann nur noch auf das Ergebnis.
    authPruefung.current = authServiceAvailable();
    const q = new URLSearchParams(window.location.search);
    const f = q.get("fach");
    if (f && FACH_GRUPPEN.some((g) => g.faecher.some((s) => s.id === f))) setFach(f);
    setZiel(demoWeiter(q.get("weiter")));
  }, []);

  async function start() {
    if (!fach) {
      setError({ art: "fach", text: "Bitte wählen Sie zuerst Ihr Fachgebiet." });
      return;
    }
    // Technische Ursache ins Fehlerprotokoll, dem Besucher nur der einfache Satz.
    const allgemein = (meldung: string) => {
      fehlerMelden(new Error(meldung));
      setBusy(false);
      setError({ art: "allgemein" });
    };
    setBusy(true);
    setError(null);
    // Erst den Anmeldedienst prüfen (läuft schon seit dem Öffnen der Seite), dann anlegen. So entsteht
    // keine Demo-Praxis und kein Versuch zählt gegen die Grenze, wenn die Anmeldung gerade gestört ist.
    const authOk = await (authPruefung.current ?? authServiceAvailable());
    if (!authOk) {
      authPruefung.current = null; // beim nächsten Klick neu prüfen
      allgemein(DEMO_PROTOKOLL.anmeldedienst);
      return;
    }
    const res = await fetch("/api/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fach }) }).catch(() => null);
    if (!res) {
      allgemein(DEMO_PROTOKOLL.verbindung);
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // Nur die Texte für „Fach fehlt“ (400) und „zu viele“ (429) sind für Besucher gedacht. Alles andere geht ins Protokoll.
      if ((res.status === 400 || res.status === 429) && typeof data.error === "string") {
        setBusy(false);
        setError({ art: res.status === 429 ? "zuViele" : "fach", text: data.error });
        return;
      }
      allgemein(DEMO_PROTOKOLL.antwort(res.status));
      return;
    }
    let result: Awaited<ReturnType<typeof signIn>>;
    try {
      result = await signIn("credentials", { email: data.email, password: data.password, redirect: false });
    } catch {
      result = undefined;
    }
    if (!result || result.error) {
      allgemein(DEMO_PROTOKOLL.anmeldung);
      return;
    }
    // Prüfen, ob die Sitzung wirklich steht; sonst landet man stumm wieder auf dem Login.
    const session = await fetch("/api/auth/session").then((r) => r.json()).catch(() => null);
    if (!session?.user) {
      allgemein(DEMO_PROTOKOLL.sitzung);
      return;
    }
    window.location.assign(ziel);
  }

  return (
    <main className="website flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/sorrida-mark.webp" alt="" className="mx-auto mb-3 h-24 w-auto" />
        <p className="font-brand text-3xl text-brand-700">SORRIDA</p>
        <h1 className="mt-1 text-sm font-normal text-slate-500">Gastzugang</h1>

        <div className="card mt-6 space-y-4 text-left">
          <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-900" data-testid="demo-zugang">
            Sie sehen Sorrida als <b>Geschäftsführung der Praxis</b>. Die Patientenansicht öffnen Sie von dort aus über den Link zum Behandlungsweg eines
            Patienten, so wie Ihre Patienten es später auch bekommen.
          </p>
          <div>
            <label className="label" htmlFor="demo-fach">Ihr Fachgebiet</label>
            <select id="demo-fach" className="input" value={fach} onChange={(e) => { setFach(e.target.value); setError(null); }} data-testid="demo-fach">
              <option value="" disabled>Bitte wählen …</option>
              {FACH_GRUPPEN.map((g) => (
                <optgroup key={g.titel} label={g.titel}>
                  {g.faecher.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">Die Demo-Praxis bekommt die Leistungen, Regeln und Beispielpatienten dieses Fachs.</p>
          </div>
          <p className="text-sm text-slate-700">
            Sie bekommen eine eigene, überschaubare Demo-Praxis mit 30 bis 80 erfundenen Patienten, Vorschlägen, Rückmeldungen und Anamnesen aus mehreren Monaten. Alles lässt sich
            ausprobieren, auch der Patienten-Link und der Anamnesebogen.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-500">
            <li>Keine Anmeldung, keine E-Mail nötig</li>
            <li>Bitte keine echten Patientendaten eingeben</li>
            <li>Der Zugang und alle Eingaben werden nach 24 Stunden gelöscht</li>
          </ul>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" data-testid="demo-fehler">
              {error.art === "allgemein" ? (
                <>
                  {DEMO_FEHLER.replace(/ schreiben Sie uns\.$/, " ")}
                  <a href={`mailto:${BETREIBER.email}`} className="font-medium underline">schreiben Sie uns</a>.
                </>
              ) : (
                error.text
              )}
            </p>
          )}
          <button type="button" onClick={start} disabled={busy} className="btn-primary w-full">
            {busy ? "Demo-Praxis wird angelegt …" : "Demo-Praxis öffnen"}
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-500">
          Schon einen Zugang? <Link href="/login" className="font-medium text-brand-600 hover:underline">Anmelden</Link>
          {" · "}
          <Link href="/" className="hover:underline">Zur Website</Link>
        </p>
        <p className="mt-2 text-sm text-slate-500" data-testid="demo-pilot">
          Lieber gemeinsam mit uns ansehen? <Link href={PILOT_ZIEL} className="font-medium text-brand-600 hover:underline">Pilotplatz anfragen</Link>
        </p>
        <p className="mt-4 text-xs text-slate-500" data-testid="demo-rechtliches">
          <Link href="/impressum" className="hover:underline">Impressum</Link> ·{" "}
          <Link href="/datenschutz" className="hover:underline">Datenschutz</Link> ·{" "}
          <Link href="/avv" className="hover:underline">AVV-Muster</Link>
        </p>
      </div>
    </main>
  );
}
