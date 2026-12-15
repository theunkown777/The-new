"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Haken } from "@/components/Haken";
import { Sendefehler } from "@/components/website/Sendefehler";
import { PILOT_DANKE } from "@/lib/einstieg";
import { LEAD_BEHANDLER, behandlerWort, pilotPflichtPruefen, pvsFuer, type PilotFachArt, type PilotFachGruppe } from "@/lib/leadFelder";

// Anfrage für einen Pilotplatz: nur das Formular. Die Erklärung (So geht es weiter, Bedingungen, vier Kernfragen) steht
// auf der Pilot-Ansicht der Hilfe-Seite (app/hilfe/page.tsx, /hilfe?anliegen=pilot), dem einen Ort für die Anfrage.
// Schickt an /api/leads (Honeypot, Rate-Limit, Benachrichtigung an LEAD_NOTIFY_EMAIL).
// Für Einsteiger: Optionale Felder sind als „(optional)“ markiert. Vor dem Senden prüft das Formular alle Pflichtfelder mit
// denselben Regeln wie der Server (lib/leads.ts) und zeigt jeden Fehler direkt am Feld (aria-invalid, aria-describedby);
// der Fokus geht auf das erste fehlerhafte Feld. Nach dem Senden geht der Fokus auf die Fehlermeldung oder die Bestätigung.

// Pflichtfelder prüft der Browser mit pilotPflichtPruefen (lib/leadFelder.ts): dieselben Regeln und Meldungen wie
// leadSchema, aber ohne zod und ohne die Fächerliste im Browser. Der Server prüft danach mit leadSchema.
type Feld = "practiceName" | "contactName" | "contact" | "consent";
const FELD_ID: Record<Feld, string> = { practiceName: "p-praxis", contactName: "p-name", contact: "p-kontakt", consent: "p-einwilligung" };
const REIHENFOLGE: Feld[] = ["practiceName", "contactName", "contact", "consent"];

export function PilotProgram({
  fach,
  kurz,
  name,
  dental = false,
  therapie = false,
  faecher,
}: {
  fach: string;
  kurz: string;
  /** Name des vorausgewählten Fachs, sichtbar über dem Formular. Ohne Namen keine Zeile. */
  name?: string;
  dental?: boolean;
  therapie?: boolean;
  /** Ohne vorgegebenes Fach: Fachwahl als erstes Feld (vom Server gebaut, lib/fachRegister.ts). Ohne Wahl geht „andere“. */
  faecher?: PilotFachGruppe[];
}) {
  const [wahl, setWahl] = useState("");
  const [form, setForm] = useState({ practiceName: "", contactName: "", dentists: "1", contact: "", pvs: "", callbackTime: "egal", website: "" });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  // Sendefehler: null = keiner, sonst der Grund vom Server ("" ohne Grund). Die Meldung nennt dazu die E-Mail-Adresse.
  const [error, setError] = useState<string | null>(null);
  const [fehler, setFehler] = useState<Partial<Record<Feld, string>>>({});
  const meldung = useRef<HTMLParagraphElement>(null);
  const danke = useRef<HTMLParagraphElement>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm({ ...form, [k]: e.target.value });
    if (k in fehler) setFehler({ ...fehler, [k]: undefined });
  };
  // Art des Fachs: aus der Wahl im Formular oder aus dem Fach in der Adresse. Sie schaltet Beschriftung und Praxissoftware.
  const gewaehlt = faecher?.flatMap((g) => g.eintraege).find((e) => e.id === wahl);
  const art: PilotFachArt = faecher ? (gewaehlt?.art ?? "andere") : dental ? "zahn" : therapie ? "therapie" : "arzt";
  const pvsList = pvsFuer(art);
  const fachWaehlen = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const neu = faecher?.flatMap((g) => g.eintraege).find((x) => x.id === e.target.value);
    setWahl(e.target.value);
    // Passt die gewählte Praxissoftware nicht mehr zum Fach, wird sie zurückgesetzt.
    if (form.pvs && !["andere", "weiß nicht", ...pvsFuer(neu?.art ?? "andere")].includes(form.pvs)) setForm({ ...form, pvs: "" });
  };

  // Nach dem Senden: Fokus auf die Bestätigung bzw. die Fehlermeldung, damit er nicht im leeren Dokument landet.
  useEffect(() => {
    if (state === "done") danke.current?.focus();
  }, [state]);
  useEffect(() => {
    if (error !== null) meldung.current?.focus();
  }, [error]);

  /** Fehler je Feld; leer, wenn alles passt. */
  const pruefen = (): Partial<Record<Feld, string>> => {
    const neu: Partial<Record<Feld, string>> = pilotPflichtPruefen(form);
    if (!consent) neu.consent = "Bitte der Speicherung Ihrer Angaben zustimmen.";
    return neu;
  };
  const feld = (k: Feld) => ({
    "aria-invalid": fehler[k] ? true : undefined,
    "aria-describedby": fehler[k] ? `${FELD_ID[k]}-fehler` : undefined,
  });
  const fehlerText = (k: Feld) =>
    fehler[k] ? (
      <p id={`${FELD_ID[k]}-fehler`} className="d-k mt-1 text-red-700" data-testid={`pilot-fehler-${k}`}>
        {fehler[k]}
      </p>
    ) : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const neu = pruefen();
    setFehler(neu);
    setError(null);
    const erstes = REIHENFOLGE.find((k) => neu[k]);
    if (erstes) {
      document.getElementById(FELD_ID[erstes])?.focus();
      return;
    }
    setState("sending");
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, pvs: form.pvs || undefined, specialty: faecher ? wahl || "andere" : fach }),
    }).catch(() => null);
    if (res?.ok) return setState("done");
    const data = await res?.json().catch(() => null);
    setError(typeof data?.error === "string" ? data.error : "");
    setState("idle");
  }

  return (
    <section id="pilot" className="scroll-mt-6" data-testid="pilot-program" aria-label="Anfrage für einen Pilotplatz">
      {state === "done" ? (
        <p ref={danke} tabIndex={-1} className="d-g focus:outline-none" role="status" data-testid="pilot-danke">
          <Haken />
          {PILOT_DANKE}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-6" noValidate>
          {name && (
            <p className="d-k text-tinte-2" data-testid="pilot-fach">
              Anfrage für: <span className="font-semibold text-tinte">{name}</span>
            </p>
          )}
          {faecher && (
            <div>
              <label className="label" htmlFor="p-fach">
                Ihr Fach <span className="font-normal text-tinte-2">(optional)</span>
              </label>
              <select id="p-fach" className="input" value={wahl} onChange={fachWaehlen} data-testid="pilot-fach-wahl">
                <option value="">Bitte wählen</option>
                {faecher.map((g) => (
                  <optgroup key={g.gruppe} label={g.gruppe}>
                    {g.eintraege.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label" htmlFor="p-praxis">Praxis</label>
            <input id="p-praxis" className="input" required autoComplete="organization" value={form.practiceName} onChange={set("practiceName")} placeholder={`z. B. ${kurz} am Markt`} {...feld("practiceName")} />
            {fehlerText("practiceName")}
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-name">Ihr Name</label>
              <input id="p-name" className="input" required autoComplete="name" value={form.contactName} onChange={set("contactName")} {...feld("contactName")} />
              {fehlerText("contactName")}
            </div>
            <div>
              <label className="label" htmlFor="p-beh">{behandlerWort(art)}</label>
              <select id="p-beh" className="input" value={form.dentists} onChange={set("dentists")}>
                {LEAD_BEHANDLER.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="p-kontakt">Telefon oder E-Mail</label>
            <input id="p-kontakt" className="input" required value={form.contact} onChange={set("contact")} {...feld("contact")} />
            {fehlerText("contact")}
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-pvs">
                Praxissoftware <span className="font-normal text-tinte-2">(optional)</span>
              </label>
              <select id="p-pvs" className="input" value={form.pvs} onChange={set("pvs")}>
                <option value="">bitte wählen</option>
                {[...pvsList, "andere", "weiß nicht"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="p-zeit">
                Rückruf am besten <span className="font-normal text-tinte-2">(optional)</span>
              </label>
              <select id="p-zeit" className="input" value={form.callbackTime} onChange={set("callbackTime")}>
                {["egal", "vormittags", "mittags", "nachmittags"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label htmlFor="p-web">Website</label>
            <input id="p-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
          </div>
          <div>
            <label className="d-k flex items-start gap-4 text-tinte-2">
              <input
                id={FELD_ID.consent}
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-brand-700"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (e.target.checked) setFehler({ ...fehler, consent: undefined });
                }}
                {...feld("consent")}
              />
              <span>
                Ich bin einverstanden, dass Sorrida meine Angaben speichert, um mich wegen des Pilotprogramms zu kontaktieren (
                <Link href="/datenschutz" prefetch={false} className="j-link">Datenschutz</Link>).
              </span>
            </label>
            {fehlerText("consent")}
          </div>
          {error !== null && (
            <p ref={meldung} tabIndex={-1} className="d-k text-red-700 focus:outline-none" role="alert" data-testid="pilot-fehler">
              <Sendefehler grund={error} />
            </p>
          )}
          <button className="j-knopf j-knopf-voll w-full sm:w-auto" disabled={state === "sending"}>
            {state === "sending" ? "Wird gesendet …" : "Pilotplatz anfragen"}
          </button>
        </form>
      )}
    </section>
  );
}
