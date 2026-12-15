"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { authServiceAvailable } from "@/lib/authAvailable";
import { FACH_GRUPPEN } from "@/lib/specialties";
import { BETREIBER } from "@/lib/betreiber";
import { DEMO_FEHLER, DEMO_PROTOKOLL } from "@/lib/demoFehler";
import { fehlerMelden } from "@/components/fehlerMelden";

/**
 * Was der Besucher sieht: „fach“ (Fach fehlt), „zuViele“ (Grenze je Anschluss) oder „allgemein“ (alles andere).
 * Bei „allgemein“ steht nur DEMO_FEHLER da; die Technik geht ins Fehlerprotokoll (lib/demoFehler.ts).
 */
type DemoFehlerZustand = { art: "fach" | "zuViele"; text: string } | { art: "allgemein" };

// Einstieg „Demo-Praxis ausprobieren“: legt per Klick eine eigene Demo-Praxis an und
// meldet direkt an. Bewusst per Knopf statt automatisch, damit Suchmaschinen
// und Link-Vorschauen keine Gastzugänge erzeugen.
export default function DemoPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<DemoFehlerZustand | null>(null);
  const [fach, setFach] = useState<string>("");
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
    window.location.assign("/dashboard");
  }

  return (
    <main className="journal website min-h-screen">
      <header className="border-b border-linie">
        <div className="d-rahmen py-3">
          <Link href="/" prefetch={false} className="j-link inline-flex min-h-[44px] items-center gap-3 decoration-transparent" aria-label="Sorrida Startseite">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sorrida-mark-108.webp" alt="" width={36} height={36} className="h-9 w-9" />
            <span className="font-brand text-[17px] text-brand-700">SORRIDA</span>
          </Link>
        </div>
      </header>

      <div className="d-rahmen pb-24 pt-12 lg:pt-16">
        <div className="d-satz">
          <div className="d-text">
            <h1 className="d-t1">Demo-Praxis ausprobieren</h1>
            <p className="d-t3 mt-6">Wählen Sie Ihr Fach. Danach öffnet sich eine Praxis mit erfundenen Patienten. Eine Leiste führt Sie in vier Schritten.</p>

            <div className="mt-12 max-w-[28rem]">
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
              <p className="d-f mt-2">Die Demo-Praxis bekommt die Leistungen, Regeln und Beispielpatienten dieses Fachs.</p>
            </div>

            {error && (
              <p role="alert" className="d-k mt-6 max-w-[28rem] border-l-2 border-red-700 pl-4 text-red-700" data-testid="demo-fehler">
                {error.art === "allgemein" ? (
                  <>
                    {DEMO_FEHLER.replace(/ schreiben Sie uns\.$/, " ")}
                    <a href={`mailto:${BETREIBER.email}`} className="j-link font-semibold">schreiben Sie uns</a>.
                  </>
                ) : (
                  error.text
                )}
              </p>
            )}
            <div className="mt-6">
              <button type="button" onClick={start} disabled={busy} className="j-knopf j-knopf-voll w-full disabled:opacity-60 sm:w-auto">
                {busy ? "Demo-Praxis wird angelegt …" : "Demo-Praxis öffnen"}
              </button>
              {busy && (
                <p className="d-f mt-2" role="status">
                  Das Anlegen kann einen Moment dauern.
                </p>
              )}
            </div>

            <p className="d-k mt-12">
              Sie haben schon ein Konto? <Link href="/login" className="j-link">Anmelden</Link>
              {" · "}
              <Link href="/" prefetch={false} className="j-link">Zur Website</Link>
            </p>
            <p className="d-f mt-4" data-testid="demo-rechtliches">
              <Link href="/impressum" className="j-link">Impressum</Link> ·{" "}
              <Link href="/datenschutz" className="j-link">Datenschutz</Link> ·{" "}
              <Link href="/avv" className="j-link">AVV-Muster</Link>
            </p>
          </div>

          <aside className="d-rand space-y-4 lg:pt-2">
            <p className="d-notiz" data-testid="demo-zugang">
              <b>Ihre Rolle.</b> Sie sehen Sorrida als Geschäftsführung der Praxis. Die Patientenansicht öffnen Sie von dort aus über den Link zum Behandlungsweg eines
              Patienten, so wie Ihre Patienten es später auch bekommen.
            </p>
            <p className="d-notiz">
              <b>Was drin ist.</b> Eine eigene, überschaubare Demo-Praxis mit 30 bis 80 erfundenen Patienten, Vorschlägen, Rückmeldungen und Anamnesen aus mehreren Monaten.
              Alles lässt sich ausprobieren, auch der Patienten-Link und der Anamnesebogen.
            </p>
            <p className="d-notiz">
              <b>Ohne Anmeldung.</b> Keine E-Mail nötig. Bitte geben Sie keine echten Patientendaten ein.
            </p>
            <p className="d-notiz">
              <b>Nach 24 Stunden gelöscht.</b> Der Zugang und alle Eingaben werden danach gelöscht.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}
